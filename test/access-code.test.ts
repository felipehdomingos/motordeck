import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { runMigrations } from '../deploy/migrate-lib.mjs';
import { accessCodeMaxAttempts, authenticateAdmin, findInviteContact, requestAccessCode, resetAdminPassword, verifyAccessCode } from '../src/lib/admin-access';
import { maskEmail } from '../src/lib/email';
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

  const wrongFor = (code: string) => (code === '12345678' ? '87654321' : '12345678');

  it('o e-mail aparece mascarado, e só para quem tem o convite válido do próprio cliente', async () => {
    assert.equal(maskEmail('teste@gmail.com'), 'te***@gm***.com');
    assert.equal(maskEmail('a@b.com.br'), 'a***@b***.com.br');
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite);
    assert.equal((await findInviteContact(alpha.tenantId, invite.token))?.email, 'ana@alfa.com');
    assert.equal(await findInviteContact(beta.tenantId, invite.token), undefined); // outro cliente
    assert.equal(await findInviteContact(alpha.tenantId, 'token-inventado'), undefined);
  });

  it('passo 2 confere o código e devolve uma autorização; o passo 3 define a senha uma única vez', async () => {
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite?.code);
    assert.match(invite.code, /^\d{8}$/);
    assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, wrongFor(invite.code)), undefined);
    const spaced = `${invite.code.slice(0, 4)} ${invite.code.slice(4)}`; // com espaço também vale
    const ticket = await verifyAccessCode(alpha.tenantId, { identity: 'ANA@alfa.com' }, spaced);
    assert.ok(ticket);
    assert.equal(await resetAdminPassword(alpha.tenantId, invite.token, 'senha-do-link-123'), false); // o link do convite caiu junto
    assert.equal(await resetAdminPassword(beta.tenantId, ticket, 'senha-nova-123'), false); // a autorização é do cliente certo
    assert.equal(await resetAdminPassword(alpha.tenantId, ticket, 'senha-nova-123'), true);
    assert.equal((await authenticateAdmin(alpha.tenantId, 'ana@alfa.com', 'senha-nova-123'))?.role, 'owner');
    assert.equal(await resetAdminPassword(alpha.tenantId, ticket, 'outra-senha-123'), false);
    assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, invite.code), undefined);
  });

  it('funciona também pelo convite, sem digitar e-mail ou usuário', async () => {
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite?.code);
    const ticket = await verifyAccessCode(alpha.tenantId, { token: invite.token }, invite.code);
    assert.ok(ticket);
    assert.equal(await resetAdminPassword(alpha.tenantId, ticket, 'senha-nova-456'), true);
  });

  it('gerar um novo convite apaga o código anterior', async () => {
    const first = await inviteTenantOwner(alpha.tenantId);
    const second = await inviteTenantOwner(alpha.tenantId);
    assert.ok(first?.code && second?.code);
    if (first.code !== second.code) assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, first.code), undefined);
    assert.ok(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, second.code));
  });

  it('trava depois de 5 erros, mesmo com o código certo', async () => {
    const invite = await inviteTenantOwner(alpha.tenantId);
    assert.ok(invite?.code);
    for (let i = 0; i < accessCodeMaxAttempts; i++) assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, wrongFor(invite.code)), undefined);
    assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, invite.code), undefined);
  });

  it('o código de um cliente não vale em outro, nem para conta inexistente ou código malformado', async () => {
    const invite = await inviteTenantOwner(beta.tenantId);
    assert.ok(invite?.code);
    assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@beta.com' }, invite.code), undefined);
    assert.equal(await verifyAccessCode(beta.tenantId, { identity: 'ninguem@beta.com' }, invite.code), undefined);
    assert.equal(await verifyAccessCode(beta.tenantId, { identity: 'ana@beta.com' }, '1234'), undefined);
    assert.ok(await verifyAccessCode(beta.tenantId, { identity: 'ana@beta.com' }, invite.code));
  });

  it('o cliente pode pedir um código novo a cada 60 segundos; o novo substitui o anterior', async () => {
    assert.equal(await requestAccessCode(alpha.tenantId, { identity: 'ninguem@alfa.com' }), undefined); // inexistente: sem código, sem erro
    const first = await requestAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' });
    assert.ok(first);
    assert.equal(first.user.email, 'ana@alfa.com');
    assert.equal(await requestAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }), undefined); // dentro dos 60 s
    await db.query(`UPDATE admin_password_resets SET code_requested_at = now() - interval '61 seconds'`);
    const second = await requestAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' });
    assert.ok(second);
    if (first.code !== second.code) assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, first.code), undefined);
    const ticket = await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, second.code);
    assert.ok(ticket);
    assert.equal(await resetAdminPassword(alpha.tenantId, ticket, 'senha-nova-abc'), true);
  });

  it('o pedido com convite reaproveita o convite: o código novo vale e o link continua valendo', async () => {
    const invite = await inviteTenantOwner(beta.tenantId);
    assert.ok(invite);
    const issued = await requestAccessCode(beta.tenantId, { token: invite.token });
    assert.ok(issued);
    const [row] = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM admin_password_resets WHERE user_id = $1', [beta.userId])).rows;
    assert.equal(row.n, 1); // mesma linha, sem criar outro convite
    assert.equal(await resetAdminPassword(beta.tenantId, invite.token, 'senha-pelo-link-1'), true);
  });

  it('o código pedido vale 15 minutos e a autorização do passo 3 vale 10', async () => {
    await db.query('DELETE FROM admin_password_resets');
    const issued = await requestAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' });
    assert.ok(issued);
    await db.query(`UPDATE admin_password_resets SET code_requested_at = now() - interval '16 minutes'`);
    assert.equal(await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, issued.code), undefined);
    await db.query('DELETE FROM admin_password_resets');
    const again = await requestAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' });
    assert.ok(again);
    const ticket = await verifyAccessCode(alpha.tenantId, { identity: 'ana@alfa.com' }, again.code);
    assert.ok(ticket);
    await db.query(`UPDATE admin_password_resets SET expires_at = now() - interval '1 second'`);
    assert.equal(await resetAdminPassword(alpha.tenantId, ticket, 'senha-nova-xyz'), false);
  });

  it('admin.<domínio> e www.<domínio> valem para o cliente do domínio, só nos domínios com painel separado', async () => {
    clearTenantCache();
    assert.equal(await findTenantByHost('admin.alfa.example.com'), undefined);
    process.env.ADMIN_SPLIT_DOMAINS = 'alfa.example.com';
    clearTenantCache();
    assert.equal((await findTenantByHost('admin.alfa.example.com'))?.id, alpha.tenantId);
    assert.equal((await findTenantByHost('www.alfa.example.com'))?.id, alpha.tenantId);
    assert.equal(await findTenantByHost('admin.beta.example.com'), undefined); // beta não tem painel separado
    assert.equal(hostRedirect('alfa.example.com', '/primeiro-acesso', '?convite=abc', ['alfa.example.com']), 'https://admin.alfa.example.com/primeiro-acesso?convite=abc');
    assert.equal(hostRedirect('admin.alfa.example.com', '/api/auth/verify-code', '', ['alfa.example.com']), undefined);
  });
});
