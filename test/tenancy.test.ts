import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { ensureBootstrapDomain, runMigrations } from '../deploy/migrate-lib.mjs';
import { adminSessionCookie, authenticateAdmin, createAdminSession, createAdminUser, createPasswordReset, getAdminSession, hasAdminUsers, resetAdminPassword } from '../src/lib/admin-access';
import { useQueryRunner } from '../src/lib/postgres';
import { clearTenantCache, findTenantByHost } from '../src/lib/tenant';
import { deleteVehicle, findPhoto, findPublished, listAdmin, listPublished, storeVehicle } from '../src/lib/vehicle-storage';
import type { LocalVehicle } from '../src/lib/local-vehicles';
import { completeTask, loadAgenda, saveTask } from '../src/lib/agenda';
import { deleteEntry, listEntries, saveEntry, settleEntry } from '../src/lib/finance';
import { commissionToPayable, deleteCommission, listCommissions, saveCommission, setCommissionStatus } from '../src/lib/commissions';
import { deleteInteraction, listInteractions, saveInteraction } from '../src/lib/interactions';
import { importClients } from '../src/lib/import';
import { buildExport } from '../src/lib/exports';
import { loadReport } from '../src/lib/reports';
import { parseCsv, toCsv } from '../src/lib/csv';
import { listAutomations, runAutomations, saveAutomation } from '../src/lib/automations';
import { listTeam, teamStats } from '../src/lib/team';
import { loadPortfolio } from '../src/lib/portfolio';
import { listProposals, saveProposal } from '../src/lib/proposals';
import { deleteDeal, listDeals, moveDeal, saveDeal } from '../src/lib/deals';

const migrationsDir = fileURLToPath(new URL('../deploy/migrations', import.meta.url));
const password = 'uma-senha-bem-longa-123';
const permissions = ['vehicles:read', 'vehicles:write'] as const;
const jpeg = 'data:image/jpeg;base64,/9j/AAAA';

const db = new PGlite();
const migrationDb = {
  async query(sql: string, params?: unknown[]) {
    if (params?.length) return db.query(sql, params);
    const results = await db.exec(sql);
    return { rows: results.at(-1)?.rows ?? [] } as { rows: Record<string, unknown>[] };
  },
};

function vehicle(slug: string, brand: string, overrides: Partial<LocalVehicle> = {}): LocalVehicle {
  return {
    slug, brand, model: 'Modelo', version: 'V', plate: 'ABC1D23', year: 2020, manufactureYear: 2020, mileage: 1000, price: 50000,
    transmission: 'Manual', fuel: 'Flex', color: 'Preto', type: 'Hatch', notes: '', status: 'Disponível', featured: false,
    images: [jpeg], draft: false, createdAt: new Date().toISOString(), local: true, ...overrides,
  } as LocalVehicle;
}

const cookie = (token: string) => new Headers({ cookie: `${adminSessionCookie}=${token}` });
const requestFor = (host: string, token: string) => { const h = cookie(token); h.set('host', host); return h; };

describe('multi-cliente', () => {
  before(async () => {
    useQueryRunner(async (sql, values) => (await db.query(sql, values as unknown[])).rows);
    // Estado "antes do multi-cliente": só a migração 001, com dados reais de um cliente único.
    const legacy = await mkdtemp(join(tmpdir(), 'motordeck-mig-'));
    await cp(join(migrationsDir, '001_baseline.sql'), join(legacy, '001_baseline.sql'));
    await runMigrations(migrationDb, legacy, () => undefined);
    await rm(legacy, { recursive: true, force: true });
    await db.query(`INSERT INTO mesquiatti_vehicles (slug, details, draft, images) VALUES ('local-legado', '{"brand":"Legado","status":"Disponível"}', false, ARRAY['${jpeg}'])`);
    await db.query(`INSERT INTO admin_users (id, username, email, name, password_hash, role) VALUES ('u-legado', 'bruno', 'bruno@example.com', 'Bruno', 'x', 'owner')`);
  });

  after(async () => {
    useQueryRunner(undefined);
    await db.close();
  });

  it('migra os dados existentes para o primeiro cliente e é idempotente', async () => {
    const applied = await runMigrations(migrationDb, migrationsDir, () => undefined);
    assert.deepEqual(applied, ['002_multitenant.sql', '003_access_codes.sql', '004_code_requests.sql', '005_crm.sql', '006_vehicle_owner.sql', '007_modules_consortium.sql', '008_contemplation.sql', '009_client_address.sql', '010_vehicle_deals.sql', '011_proposals_agenda_finance.sql', '012_commissions.sql', '013_interactions.sql', '014_team_automations.sql']);
    assert.deepEqual(await runMigrations(migrationDb, migrationsDir, () => undefined), []);
    assert.equal((await readdir(migrationsDir)).length, 14);

    const vehicles = (await db.query<{ tenant_id: string; slug: string }>('SELECT tenant_id, slug FROM vehicles')).rows;
    assert.deepEqual(vehicles, [{ tenant_id: 'mesquiatti', slug: 'local-legado' }]);
    const users = (await db.query<{ tenant_id: string }>('SELECT tenant_id FROM admin_users')).rows;
    assert.deepEqual(users, [{ tenant_id: 'mesquiatti' }]);
  });

  it('associa o domínio do serviço ao primeiro cliente sem sobrescrever domínios existentes', async () => {
    assert.equal(await ensureBootstrapDomain(migrationDb, 'https://App.Example.com'), 'app.example.com');
    await ensureBootstrapDomain(migrationDb, 'https://app.example.com');
    const rows = (await db.query<{ host: string; tenant_id: string }>('SELECT host, tenant_id FROM tenant_domains')).rows;
    assert.deepEqual(rows, [{ host: 'app.example.com', tenant_id: 'mesquiatti' }]);
  });

  it('resolve o cliente pelo domínio, ignora porta e caixa, e rejeita domínio desconhecido ou suspenso', async () => {
    await db.query(`INSERT INTO tenants (id, slug, name) VALUES ('t-a', 'loja-a', 'Loja A'), ('t-b', 'loja-b', 'Loja B'), ('t-s', 'loja-s', 'Suspensa')`);
    await db.query(`UPDATE tenants SET status = 'suspended' WHERE id = 't-s'`);
    await db.query(`INSERT INTO tenant_domains (host, tenant_id) VALUES ('a.example.com', 't-a'), ('b.example.com', 't-b'), ('s.example.com', 't-s')`);
    clearTenantCache();
    assert.equal((await findTenantByHost('A.Example.com:443'))?.id, 't-a');
    assert.equal((await findTenantByHost('b.example.com'))?.id, 't-b');
    assert.equal(await findTenantByHost('outro.example.com'), undefined);
    assert.equal(await findTenantByHost('s.example.com'), undefined);
    assert.equal(await findTenantByHost(''), undefined);
    assert.equal(await findTenantByHost("a.example.com' OR '1'='1"), undefined);
  });

  it('mantém veículos isolados, mesmo com o mesmo slug em dois clientes', async () => {
    await storeVehicle('t-a', vehicle('local-civic', 'Honda A'), false);
    await storeVehicle('t-b', vehicle('local-civic', 'Honda B'), false);
    await storeVehicle('t-b', vehicle('local-so-b', 'Fiat B'), false);
    await storeVehicle('t-a', vehicle('local-rascunho', 'Rascunho A', { draft: true }), false);

    assert.deepEqual((await listPublished('t-a')).map(v => v.brand), ['Honda A']);
    assert.deepEqual((await listPublished('t-b')).map(v => v.brand).sort(), ['Fiat B', 'Honda B']);
    assert.equal((await findPublished('t-a', 'local-civic'))?.brand, 'Honda A');
    assert.equal((await findPublished('t-b', 'local-civic'))?.brand, 'Honda B');
    assert.equal(await findPublished('t-a', 'local-so-b'), undefined);
    assert.equal(await findPhoto('t-a', 'local-so-b', '1'), undefined);
    assert.equal(await findPhoto('t-b', 'local-so-b', '1'), jpeg);
    assert.deepEqual((await listAdmin('t-a')).map(v => v.slug).sort(), ['local-civic', 'local-rascunho']);
    assert.deepEqual((await listAdmin('mesquiatti')).map(v => v.slug), ['local-legado']);
  });

  it('módulos: o cliente começa só com veículos, aceita consórcio e rejeita módulo desconhecido', async () => {
    const [before] = await db.query<{ modules: string[] }>(`SELECT modules FROM tenants WHERE id = 'mesquiatti'`).then(r => r.rows);
    assert.deepEqual(before.modules, ['vehicles']);
    await db.query(`UPDATE tenants SET modules = ARRAY['vehicles','consortium']::text[] WHERE id = 'mesquiatti'`);
    await assert.rejects(db.query(`UPDATE tenants SET modules = ARRAY['outro']::text[] WHERE id = 'mesquiatti'`));
    await db.query(`UPDATE tenants SET modules = ARRAY['vehicles']::text[] WHERE id = 'mesquiatti'`);
  });

  it('funil de veículos: etapa válida, isolado por cliente da loja e apagado junto com o tenant', async () => {
    await db.query(`INSERT INTO crm_clients (id, tenant_id, name, phone) VALUES ('cli-deal', 't-a', 'Joao Funil', '11977770001') ON CONFLICT DO NOTHING`);
    await db.query(`INSERT INTO vehicle_deals (id, tenant_id, client_id, interest, stage) VALUES ('d-1', 't-a', 'cli-deal', 'Civic', 'visit')`);
    await assert.rejects(db.query(`INSERT INTO vehicle_deals (id, tenant_id, client_id, stage) VALUES ('d-2', 't-a', 'cli-deal', 'inexistente')`));
    const rows = (await db.query<{ id: string }>(`SELECT id FROM vehicle_deals WHERE tenant_id = 't-b'`)).rows;
    assert.deepEqual(rows, []);
  });

  it('financeiro, propostas e agenda: separados por área e com valores válidos', async () => {
    await db.query(`INSERT INTO crm_clients (id, tenant_id, name, phone) VALUES ('cli-fin', 't-a', 'Ana Financeiro', '11966660001') ON CONFLICT DO NOTHING`);
    await db.query(`INSERT INTO finance_entries (id, tenant_id, area, kind, description, amount_cents, due_date) VALUES ('f-1', 't-a', 'vehicles', 'payable', 'Aluguel', 150000, '2030-01-10')`);
    await assert.rejects(db.query(`INSERT INTO finance_entries (id, tenant_id, area, kind, description, amount_cents, due_date) VALUES ('f-2', 't-a', 'vehicles', 'payable', 'Zero', 0, '2030-01-10')`));
    await assert.rejects(db.query(`INSERT INTO finance_entries (id, tenant_id, area, kind, description, amount_cents, due_date) VALUES ('f-3', 't-a', 'outra', 'payable', 'Área inválida', 100, '2030-01-10')`));
    await assert.rejects(db.query(`INSERT INTO finance_entries (id, tenant_id, area, kind, description, amount_cents, due_date) VALUES ('f-4', 't-a', 'vehicles', 'outro', 'Tipo inválido', 100, '2030-01-10')`));
    const own = (await db.query(`SELECT id FROM finance_entries WHERE tenant_id = 't-a' AND area = 'consortium'`)).rows;
    assert.deepEqual(own, []);
    await db.query(`INSERT INTO crm_proposals (id, tenant_id, area, client_id, title) VALUES ('p-1', 't-a', 'consortium', 'cli-fin', 'Carta 80 mil')`);
    await assert.rejects(db.query(`INSERT INTO crm_proposals (id, tenant_id, area, client_id, title, status) VALUES ('p-2', 't-a', 'consortium', 'cli-fin', 'X', 'inexistente')`));
    await db.query(`INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date) VALUES ('t-1', 't-a', 'vehicles', 'cli-fin', 'Ligar', '2030-01-10')`);
  });

  it('as consultas do funil, propostas, agenda e financeiro rodam e respeitam área e loja', async () => {
    const t = 't-a';
    const dealId = await saveDeal(t, { clientId: 'cli-fin', interest: 'Civic', stage: 'visit', valueCents: 5000000, nextReturn: '2020-01-01' });
    assert.equal((await listDeals(t)).length >= 1, true);
    await moveDeal(t, dealId, 'won');
    assert.equal((await listDeals(t)).find(d => d.id === dealId)?.stage, 'won');
    await assert.rejects(moveDeal(t, dealId, 'xx'));
    await assert.rejects(moveDeal('t-b', dealId, 'lost'));
    await deleteDeal(t, dealId);

    const open = await saveEntry(t, 'vehicles', 'receivable', { description: 'Entrada Civic', amountCents: 200000, dueDate: '2020-01-01', clientId: 'cli-fin' });
    const list = await listEntries(t, 'vehicles', 'receivable');
    assert.equal(list.items.find(e => e.id === open)?.status, 'overdue');
    assert.equal(list.totals.overdue >= 200000, true);
    assert.deepEqual((await listEntries(t, 'consortium', 'receivable')).items, []);
    assert.deepEqual((await listEntries(t, 'vehicles', 'payable')).items.map(e => e.description), ['Aluguel']);
    await settleEntry(t, 'vehicles', open, { paid: true });
    assert.equal((await listEntries(t, 'vehicles', 'receivable', '', 'paid')).items[0]?.status, 'paid');
    await assert.rejects(settleEntry(t, 'consortium', open, { paid: false }));
    await assert.rejects(saveEntry(t, 'vehicles', 'payable', { description: 'x', amountCents: 0, dueDate: '2030-01-01' }));
    await deleteEntry(t, 'vehicles', open);

    await saveProposal(t, 'vehicles', { clientId: 'cli-fin', title: 'Proposta Civic', status: 'sent', validUntil: '2020-02-01', valueCents: 100 });
    assert.equal((await listProposals(t, 'vehicles')).length, 1);
    assert.equal((await listProposals(t, 'consortium')).some(p => p.title === 'Proposta Civic'), false);

    const task = await saveTask(t, 'vehicles', { title: 'Ligar de novo', dueDate: '2020-03-01', clientId: 'cli-fin' });
    const agenda = await loadAgenda(t, 'vehicles');
    assert.equal(agenda.items.some(i => i.id === task && i.overdue), true);
    assert.equal(agenda.items.some(i => i.source === 'proposal'), true);
    assert.equal((await loadAgenda(t, 'consortium')).items.some(i => i.id === task), false);
    await completeTask(t, 'vehicles', task);
    assert.equal((await loadAgenda(t, 'vehicles')).items.some(i => i.id === task), false);
  });

  it('comissões: cálculo no servidor, conta a pagar uma única vez e baixa em cascata', async () => {
    const t = 't-a';
    const id = await saveCommission(t, 'vehicles', { seller: 'João', description: 'Venda Civic', baseCents: 5000000, percentBp: 150, clientId: 'cli-fin' });
    const first = (await listCommissions(t, 'vehicles')).items.find(c => c.id === id);
    assert.equal(first?.amountCents, 75000);
    await assert.rejects(saveCommission(t, 'vehicles', { seller: 'João', description: 'x', baseCents: 100, percentBp: 20000 }));
    await commissionToPayable(t, 'vehicles', id, '2030-02-01');
    await assert.rejects(commissionToPayable(t, 'vehicles', id, '2030-02-01'));
    const payable = (await listEntries(t, 'vehicles', 'payable')).items.find(e => e.category === 'Comissão');
    assert.equal(payable?.amountCents, 75000);
    await setCommissionStatus(t, 'vehicles', id, 'paid', '2030-02-02');
    assert.equal((await listEntries(t, 'vehicles', 'payable')).items.find(e => e.category === 'Comissão')?.status, 'paid');
    await assert.rejects(deleteCommission(t, 'vehicles', id));
    assert.deepEqual((await listCommissions(t, 'consortium')).items, []);
    assert.equal((await listCommissions(t, 'vehicles')).bySeller[0]?.paid, 75000);
  });

  it('carteira: só quem fechou negócio na área', async () => {
    const t = 't-a';
    await saveDeal(t, { clientId: 'cli-fin', interest: 'Corolla', stage: 'won', valueCents: 9000000 });
    await saveDeal(t, { clientId: 'cli-fin', interest: 'Gol', stage: 'visit', valueCents: 3000000 });
    const portfolio = await loadPortfolio(t, 'vehicles');
    assert.deepEqual(portfolio.rows.map(r => r.title), ['Corolla']);
    assert.equal(portfolio.totalCents, 9000000);
    assert.deepEqual((await loadPortfolio(t, 'consortium')).rows, []);
  });

  it('atendimento, relatório, exportação e importação rodam por área e loja', async () => {
    const t = 't-a';
    const id = await saveInteraction(t, 'vehicles', 'Atendente', { clientId: 'cli-fin', channel: 'whatsapp', note: 'Pediu foto do Civic' });
    assert.equal((await listInteractions(t, 'vehicles')).length, 1);
    assert.deepEqual(await listInteractions(t, 'consortium'), []);
    await assert.rejects(saveInteraction(t, 'vehicles', 'x', { clientId: 'nao-existe', note: 'x' }));
    await assert.rejects(saveInteraction(t, 'vehicles', 'x', { clientId: 'cli-fin', note: '   ' }));
    await deleteInteraction(t, 'vehicles', id);

    const report = await loadReport(t, 'vehicles', '2000-01-01', '2100-01-01');
    assert.equal(report.won >= 1, true);
    assert.equal(report.conversionPct !== null, true);
    await assert.rejects(loadReport(t, 'vehicles', '2030-02-01', '2030-01-01'));
    assert.equal((await loadReport(t, 'consortium', '2000-01-01', '2100-01-01')).won, 0);

    const csv = await buildExport(t, 'clients', 'vehicles');
    assert.equal(csv.startsWith('﻿Nome;Telefone'), true);
    assert.equal(csv.includes('Joao Funil'), true);
    assert.equal((await buildExport('t-b', 'clients', 'vehicles')).includes('Joao Funil'), false);
    for (const r of ['deals', 'quotas', 'proposals', 'receivable', 'payable', 'commissions'] as const) assert.equal((await buildExport(t, r, r === 'quotas' ? 'consortium' : 'vehicles')).startsWith('﻿'), true);
    assert.equal(toCsv(['a'], [['=1+1'], ['x;y']]).includes("'=1+1"), true);
    assert.deepEqual(parseCsv('Nome;Tel\n"Ana; B";119\n'), [['Nome', 'Tel'], ['Ana; B', '119']]);

    const result = await importClients(t, ['Nome;Telefone;E-mail;Cidade', 'Carla Import;(11) 95555-0001;carla@x.com;Santos', 'Carla Import;11955550001;;', 'Sem Fone;;;', 'João Acento;11955550002;;'].join('\n'));
    assert.deepEqual({ created: result.created, skipped: result.skipped, errors: result.errors.length }, { created: 2, skipped: 1, errors: 1 });
    await assert.rejects(importClients(t, 'Cidade\nSantos'));
  });

  it('equipe e automações: responsável por cartão, tarefas automáticas sem duplicar', async () => {
    const t = 't-a';
    await db.query(`DELETE FROM crm_tasks WHERE tenant_id = 't-a'`);
    await db.query(`DELETE FROM vehicle_deals WHERE tenant_id = 't-a'`);
    const deal = await saveDeal(t, { clientId: 'cli-fin', interest: 'Fit', stage: 'negotiating', valueCents: 4000000, seller: 'Rita' });
    const sold = await saveDeal(t, { clientId: 'cli-fin', interest: 'HB20', stage: 'won', valueCents: 6000000, seller: 'Rita' });
    await saveDeal(t, { clientId: 'cli-fin', interest: 'Uno', stage: 'new' });
    await db.query(`UPDATE vehicle_deals SET updated_at = now() - interval '10 days' WHERE id IN ($1, $2)`, [deal, sold]);
    const stats = await teamStats(t, 'vehicles');
    const rita = stats.rows.find(r => r.seller === 'Rita');
    assert.deepEqual({ open: rita?.open, won: rita?.won, wonCents: rita?.wonCents, unassigned: stats.unassigned }, { open: 1, won: 1, wonCents: 6000000, unassigned: 1 });
    assert.equal(Array.isArray(await listTeam(t)), true);

    assert.equal((await listAutomations(t, 'vehicles')).every(a => !a.enabled), true);
    await runAutomations(t, 'vehicles');
    assert.equal((await db.query(`SELECT 1 FROM crm_tasks WHERE tenant_id = 't-a'`)).rows.length, 0);
    await saveAutomation(t, 'vehicles', { kind: 'stale', enabled: true, days: 7 });
    await saveAutomation(t, 'vehicles', { kind: 'after_sale', enabled: true, days: 5 });
    await assert.rejects(saveAutomation(t, 'vehicles', { kind: 'stale', enabled: true, days: 0 }));
    await assert.rejects(saveAutomation(t, 'vehicles', { kind: 'outra', enabled: true, days: 3 }));
    await runAutomations(t, 'vehicles');
    await runAutomations(t, 'vehicles');
    const titles = (await db.query<{ title: string }>(`SELECT title FROM crm_tasks WHERE tenant_id = 't-a' AND area = 'vehicles' ORDER BY title`)).rows.map(r => r.title);
    assert.deepEqual(titles, ['Pós-venda: Ana Financeiro', 'Retomar contato: Ana Financeiro']);
    await runAutomations(t, 'consortium');
    assert.equal((await db.query(`SELECT 1 FROM crm_tasks WHERE tenant_id = 't-a' AND area = 'consortium'`)).rows.length, 0);
    await saveAutomation(t, 'consortium', { kind: 'proposal_followup', enabled: true, days: 1 });
    await db.query(`UPDATE crm_proposals SET status = 'sent', updated_at = now() - interval '3 days' WHERE tenant_id = 't-a' AND area = 'consortium'`);
    await runAutomations(t, 'consortium');
    assert.equal((await db.query(`SELECT 1 FROM crm_tasks WHERE tenant_id = 't-a' AND area = 'consortium' AND title LIKE 'Cobrar resposta%'`)).rows.length, 1);
  });

  it('guarda o proprietário e os valores internos do CRM sem expô-los no catálogo público', async () => {
    await db.query(`INSERT INTO crm_clients (id, tenant_id, name, phone) VALUES ('cli-1', 't-a', 'Maria Teste', '11988880001')`);
    await storeVehicle('t-a', vehicle('local-com-dono', 'Dono A', { ownerId: 'cli-1', kind: 'intermediary', ownerPrice: 40000, minimumPrice: 38000 }), false);
    const admin = (await listAdmin('t-a')).find(v => v.slug === 'local-com-dono');
    assert.equal(admin?.ownerId, 'cli-1');
    assert.equal(admin?.ownerName, 'Maria Teste');
    assert.equal(admin?.kind, 'intermediary');
    assert.equal(admin?.ownerPrice, 40000);
    assert.equal(admin?.minimumPrice, 38000);
    const stored = (await db.query<{ details: Record<string, unknown> }>(`SELECT details FROM vehicles WHERE slug = 'local-com-dono'`)).rows[0].details;
    for (const key of ['ownerId', 'ownerName', 'kind', 'ownerPrice', 'minimumPrice']) assert.equal(key in stored, false, `${key} não pode ir para o JSON do site`);
    const published = await findPublished('t-a', 'local-com-dono');
    assert.equal(JSON.stringify(published).includes('Maria'), false);
    assert.equal('ownerPrice' in (published ?? {}), false);
    await assert.rejects(db.query(`DELETE FROM crm_clients WHERE id = 'cli-1'`), 'cliente com veículo vinculado não pode ser apagado');
    await deleteVehicle('t-a', 'local-com-dono');
  });

  it('não permite que um cliente altere ou apague veículos de outro', async () => {
    await storeVehicle('t-a', vehicle('local-civic', 'Honda A editado'), false);
    assert.equal((await findPublished('t-b', 'local-civic'))?.brand, 'Honda B');
    await deleteVehicle('t-a', 'local-so-b');
    assert.equal((await findPublished('t-b', 'local-so-b'))?.brand, 'Fiat B');
    await deleteVehicle('t-a', 'local-civic');
    assert.equal((await findPublished('t-b', 'local-civic'))?.brand, 'Honda B');
    assert.equal(await findPublished('t-a', 'local-civic'), undefined);
  });

  it('permite o mesmo usuário e e-mail em clientes diferentes, sem misturar credenciais', async () => {
    assert.equal(await hasAdminUsers('t-a'), false);
    await createAdminUser({ tenantId: 't-a', username: 'admin', email: 'admin@loja.com', name: 'Admin A', password, role: 'owner', permissions: [...permissions] });
    await createAdminUser({ tenantId: 't-b', username: 'admin', email: 'admin@loja.com', name: 'Admin B', password: `${password}-b`, role: 'owner', permissions: [...permissions] });
    assert.equal(await hasAdminUsers('t-a'), true);
    assert.equal(await hasAdminUsers('t-s'), false);
    await assert.rejects(createAdminUser({ tenantId: 't-a', username: 'admin', email: 'outro@loja.com', name: 'Dup', password, role: 'editor', permissions: [] }));

    assert.equal((await authenticateAdmin('t-a', 'admin', password))?.name, 'Admin A');
    assert.equal((await authenticateAdmin('t-b', 'admin@loja.com', `${password}-b`))?.name, 'Admin B');
    assert.equal(await authenticateAdmin('t-a', 'admin', `${password}-b`), undefined);
    assert.equal(await authenticateAdmin('t-b', 'admin', password), undefined);
    assert.equal(await authenticateAdmin('t-s', 'admin', password), undefined);
  });

  it('só aceita a sessão no domínio do cliente do usuário', async () => {
    const userA = await authenticateAdmin('t-a', 'admin', password);
    assert.ok(userA);
    const token = await createAdminSession(userA.id);
    assert.equal((await getAdminSession(requestFor('a.example.com', token)))?.tenantId, 't-a');
    assert.equal(await getAdminSession(requestFor('b.example.com', token)), undefined);
    assert.equal(await getAdminSession(requestFor('desconhecido.example.com', token)), undefined);
    assert.equal(await getAdminSession(requestFor('s.example.com', token)), undefined);
  });

  it('não deixa um link de redefinição de um cliente valer em outro', async () => {
    const reset = await createPasswordReset('t-a', 'admin@loja.com');
    assert.ok(reset);
    assert.equal(await resetAdminPassword('t-b', reset.token, 'senha-nova-muito-longa-1'), false);
    assert.equal(await authenticateAdmin('t-a', 'admin', password) !== undefined, true);
    assert.equal(await resetAdminPassword('t-a', reset.token, 'senha-nova-muito-longa-1'), true);
    assert.equal(await authenticateAdmin('t-a', 'admin', password), undefined);
    assert.equal(await createPasswordReset('t-s', 'admin@loja.com'), undefined);
  });

  it('só admite administrador da plataforma sem cliente, e cliente sem esse papel', async () => {
    const insert = (role: string, tenant: string | null, id: string) => db.query(
      `INSERT INTO admin_users (id, tenant_id, username, email, name, password_hash, role) VALUES ($1, $2, $1, $1 || '@x.com', 'Nome', 'x', $3)`, [id, tenant, role]);
    await insert('superadmin', null, 'plataforma');
    await assert.rejects(insert('superadmin', 't-a', 'super-com-cliente'));
    await assert.rejects(insert('owner', null, 'dono-sem-cliente'));
    assert.equal(await authenticateAdmin('t-a', 'plataforma', 'x'), undefined);
    assert.equal(await hasAdminUsers('t-a'), true);
  });
});
