import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { runMigrations } from '../deploy/migrate-lib.mjs';
import { accessCodeMaxAttempts, authenticateAdmin, requestAccessCode, resetAdminPassword, resetAdminPasswordWithCode } from '../src/lib/admin-access';
import { hostRedirect } from '../src/lib/host-routing';
import { createTenantWithAdmin, inviteTenantOwner } from '../src/lib/platform';
import { useQueryRunner } from '../src/lib/postgres';
import { clearTenantCache, findTenantByHost } from '../src/lib/tenant';

const migrationsDir = fileURLToPath(new URL('../deploy/migrations', import.meta.url));
const db = new PGlite();
const migrationDb = {
  async query(sql: string, params?: unknown[]) {
    if (params?.length) return db.query(sql, params);
    const results = await db.exec(sql);
    return { rows: results.at(-1)?.rows ?? [] } as { rows: Record<string, unknown>[] };
  },
};
let alpha = { tenantId: '', userId: '' };
let beta = { tenantId: '', userId: '' };

describe('código de acesso de 8 dígitos', () => {
  before(async () => {
    useQueryRunner(async (sql, values) => (await db.query(sql, values as unknown[])).rows);
    await runMigrations(migrationDb, migrationsDir, () => undefined);
    alpha = await createTenantWithAdmin({ slug: 'alfa', name: 'Alfa', host: 'alfa.example.com', adminName: 'Ana Alfa', adminEmail: 'ana@alfa.com' });
    beta = await createTenantWithAdmin({ slug: 'beta', name: 'Beta', host: 'beta.example.com', adminName: 'Beto Beta', adminEmail: 'ana@beta.com' });
  });
  after(async () => { useQueryRunner(undefined); delete process.env.ADMIN_SPLIT_DOMAINS; await db.close(); });

  it('o convite traz link e código de 8 dígitos; o código define a senha uma única vez e encerra o link', async () => {
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite?.code);
    assert.match(invite.code, /^\d{8}$/);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', '00000000', 'senha-nova-123'), invite.code === '00000000');
    // Com espaços e traços também vale; o código certo funciona uma vez.
    const spaced = `${invite.code.slice(0, 4)} ${invite.code.slice(4)}`;
    const first = await resetAdminPasswordWithCode(alpha.tenantId, 'ANA@alfa.com', spaced, 'senha-nova-123');
    assert.equal(first || invite.code === '00000000', true);
    assert.equal((await authenticateAdmin(alpha.tenantId, 'ana@alfa.com', 'senha-nova-123'))?.role, 'owner');
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', invite.code, 'outra-senha-123'), false);
    assert.equal(await resetAdminPassword(alpha.tenantId, invite.token, 'outra-senha-123'), false); // o link caiu junto
  });

  it('gerar um novo convite apaga o código anterior', async () => {
    const first = await inviteTenantOwner(alpha.tenantId);
    const second = await inviteTenantOwner(alpha.tenantId);
    assert.ok(first?.code && second?.code);
    if (first.code !== second.code) assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', first.code, 'senha-nova-456'), false);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', second.code, 'senha-nova-456'), true);
  });

  it('trava depois de 5 erros, mesmo com o código certo', async () => {
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite?.code);
    const wrong = invite.code === '12345678' ? '87654321' : '12345678';
    for (let i = 0; i < accessCodeMaxAttempts; i++) assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', wrong, 'senha-nova-789'), false);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', invite.code, 'senha-nova-789'), false);
  });

  it('o código de um cliente não vale em outro, nem para conta inexistente ou código malformado', async () => {
    const invite = await inviteTenantOwner(beta.tenantId);
    assert.ok(invite?.code);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@beta.com', invite.code, 'senha-nova-123'), false);
    assert.equal(await resetAdminPasswordWithCode(beta.tenantId, 'ninguem@beta.com', invite.code, 'senha-nova-123'), false);
    assert.equal(await resetAdminPasswordWithCode(beta.tenantId, 'ana@beta.com', '1234', 'senha-nova-123'), false);
    assert.equal(await resetAdminPasswordWithCode(beta.tenantId, 'ana@beta.com', invite.code, 'senha-nova-123'), true);
  });

  it('o cliente pode pedir um código novo a cada 60 segundos, e o novo apaga o anterior', async () => {
    assert.equal(await requestAccessCode(alpha.tenantId, 'ninguem@alfa.com'), undefined); // conta inexistente: sem código, sem erro
    await db.query(`UPDATE admin_password_resets SET created_at = now() - interval '2 minutes'`); // convites anteriores já passaram dos 60 s
    const first = await requestAccessCode(alpha.tenantId, 'ana@alfa.com');
    assert.ok(first);
    assert.equal(first.user.email, 'ana@alfa.com');
    assert.equal(await requestAccessCode(alpha.tenantId, 'ana@alfa.com'), undefined); // dentro dos 60 s
    await db.query(`UPDATE admin_password_resets SET created_at = now() - interval '61 seconds'`);
    const second = await requestAccessCode(alpha.tenantId, 'ana@alfa.com');
    assert.ok(second);
    if (first.code !== second.code) assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', first.code, 'senha-nova-abc'), false);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', second.code, 'senha-nova-abc'), true);
    assert.equal((await authenticateAdmin(alpha.tenantId, 'ana@alfa.com', 'senha-nova-abc'))?.id, alpha.userId);
  });

  it('o código pedido expira em 15 minutos', async () => {
    await db.query(`UPDATE admin_password_resets SET created_at = now() - interval '2 minutes'`);
    const issued = await requestAccessCode(alpha.tenantId, 'ana@alfa.com');
    assert.ok(issued);
    await db.query(`UPDATE admin_password_resets SET expires_at = now() - interval '1 second'`);
    assert.equal(await resetAdminPasswordWithCode(alpha.tenantId, 'ana@alfa.com', issued.code, 'senha-nova-xyz'), false);
  });

  it('admin.<domínio> e www.<domínio> valem para o cliente do domínio, só nos domínios com painel separado', async () => {
    clearTenantCache();
    assert.equal(await findTenantByHost('admin.alfa.example.com'), undefined);
    process.env.ADMIN_SPLIT_DOMAINS = 'alfa.example.com';
    clearTenantCache();
    assert.equal((await findTenantByHost('admin.alfa.example.com'))?.id, alpha.tenantId);
    assert.equal((await findTenantByHost('www.alfa.example.com'))?.id, alpha.tenantId);
    assert.equal(await findTenantByHost('admin.beta.example.com'), undefined); // beta não tem painel separado
    assert.equal(hostRedirect('alfa.example.com', '/primeiro-acesso', '', ['alfa.example.com']), 'https://admin.alfa.example.com/primeiro-acesso');
    assert.equal(hostRedirect('admin.alfa.example.com', '/api/auth/activate', '', ['alfa.example.com']), undefined);
  });
});
