import { randomBytes } from 'node:crypto';
import { CrmError } from './crm';
import { openQuotaStatuses, quotaSegments, quotaStatuses } from './consortium-format';
import { query } from './postgres';

export type Quota = {
  id: string; clientId: string; clientName: string; clientPhone: string; administrator: string; segment: string; plan: string;
  creditCents: number | null; termMonths: number | null; installmentCents: number | null; bidCents: number | null; groupCode: string; objective: string;
  status: string; nextReturn: string | null; contemplationDate: string | null; simulationSource: string; simulationRef: string; notes: string; createdAt: string; seller: string;
};
type Row = {
  id: string; client_id: string; client_name: string; client_phone: string; administrator: string; segment: string; plan: string;
  credit_cents: string | null; term_months: number | null; installment_cents: string | null; bid_cents: string | null; group_code: string; objective: string;
  status: string; next_return: string | null; contemplation_date: string | null; simulation_source: string; simulation_ref: string; notes: string; created_at: string; seller: string;
};

const big = (v: string | null) => v === null ? null : Number(v);
const toQuota = (r: Row): Quota => ({
  id: r.id, clientId: r.client_id, clientName: r.client_name, clientPhone: r.client_phone, administrator: r.administrator, segment: r.segment, plan: r.plan,
  creditCents: big(r.credit_cents), termMonths: r.term_months, installmentCents: big(r.installment_cents), bidCents: big(r.bid_cents), groupCode: r.group_code, objective: r.objective,
  status: r.status, nextReturn: r.next_return, contemplationDate: r.contemplation_date, simulationSource: r.simulation_source, simulationRef: r.simulation_ref, notes: r.notes, createdAt: r.created_at, seller: r.seller,
});
const select = `SELECT q.id, q.client_id, c.name AS client_name, c.phone AS client_phone, q.administrator, q.segment, q.plan, q.credit_cents, q.term_months, q.installment_cents,
  q.bid_cents, q.group_code, q.objective, q.status, to_char(q.next_return, 'YYYY-MM-DD') AS next_return, to_char(q.contemplation_date, 'YYYY-MM-DD') AS contemplation_date, q.simulation_source, q.simulation_ref, q.notes, q.created_at, q.seller
  FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id`;
const like = (q: string) => `%${q.replace(/[\\%_]/g, m => '\\' + m)}%`;

const text = (value: unknown, max: number, label: string) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length > max) throw new CrmError(`${label} passou de ${max} caracteres.`);
  return v;
};
const cents = (value: unknown, label: string) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100_000_000_00) throw new CrmError(`${label} inválido.`);
  return n;
};

export async function listQuotas(tenantId: string, q = '', status = '') {
  const term = q.trim().slice(0, 120);
  const rows = await query<Row>(
    `${select} WHERE q.tenant_id = $1 AND ($2 = '' OR q.status = $2)
       AND ($3 = '' OR c.name ILIKE $4 OR q.plan ILIKE $4 OR q.group_code ILIKE $4 OR c.phone LIKE $5)
     ORDER BY q.created_at DESC, q.id LIMIT 500`,
    [tenantId, status in quotaStatuses ? status : '', term, like(term), `%${term.replace(/\D/g, '') || 'sem-digitos'}%`]);
  return rows.map(toQuota);
}

export async function getQuota(tenantId: string, id: string) {
  const [row] = await query<Row>(`${select} WHERE q.tenant_id = $1 AND q.id = $2`, [tenantId, id]);
  return row && toQuota(row);
}

export async function saveQuota(tenantId: string, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' ? input.clientId : '';
  const [client] = await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId]);
  if (!client) throw new CrmError('Escolha o cliente da cota.', 404);
  const segment = typeof input.segment === 'string' && input.segment in quotaSegments ? input.segment : 'auto';
  const status = typeof input.status === 'string' && input.status in quotaStatuses ? input.status : 'new';
  const term = input.termMonths === null || input.termMonths === undefined || input.termMonths === '' ? null : Number(input.termMonths);
  if (term !== null && (!Number.isInteger(term) || term < 1 || term > 600)) throw new CrmError('Prazo inválido (1 a 600 meses).');
  const nextReturn = typeof input.nextReturn === 'string' && input.nextReturn ? input.nextReturn : null;
  if (nextReturn && !/^\d{4}-\d{2}-\d{2}$/.test(nextReturn)) throw new CrmError('Data de retorno inválida.');
  const contemplationDate = typeof input.contemplationDate === 'string' && input.contemplationDate ? input.contemplationDate : null;
  if (contemplationDate && !/^\d{4}-\d{2}-\d{2}$/.test(contemplationDate)) throw new CrmError('Data de contemplação inválida.');
  const values = [
    clientId, text(input.administrator, 80, 'Administradora') || 'Embracon', segment, text(input.plan, 120, 'Plano'), cents(input.creditCents, 'Valor da carta'),
    term, cents(input.installmentCents, 'Parcela'), cents(input.bidCents, 'Valor do lance'), text(input.groupCode, 40, 'Grupo'), text(input.objective, 300, 'Objetivo'),
    status, nextReturn, contemplationDate, text(input.simulationRef, 200, 'Referência da simulação'), text(input.notes, 3000, 'Observações'), text(input.seller, 120, 'Responsável'),
  ];
  const cols = ['client_id', 'administrator', 'segment', 'plan', 'credit_cents', 'term_months', 'installment_cents', 'bid_cents', 'group_code', 'objective', 'status', 'next_return', 'contemplation_date', 'simulation_ref', 'notes', 'seller'];
  if (typeof input.id === 'string' && input.id) {
    const rows = await query<{ id: string }>(`UPDATE consortium_quotas SET ${cols.map((c, i) => `${c}=$${i + 3}`).join(', ')}, updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING id`, [tenantId, input.id, ...values]);
    if (!rows.length) throw new CrmError('Cota não encontrada.', 404);
    return rows[0].id;
  }
  const id = randomBytes(12).toString('hex');
  await query(`INSERT INTO consortium_quotas (id, tenant_id, ${cols.join(', ')}) VALUES ($1, $2, ${cols.map((_, i) => `$${i + 3}`).join(', ')})`, [id, tenantId, ...values]);
  return id;
}

export async function moveQuota(tenantId: string, id: string, status: unknown) {
  if (typeof status !== 'string' || !Object.hasOwn(quotaStatuses, status)) throw new CrmError('Etapa inválida.');
  const rows = await query<{ id: string }>('UPDATE consortium_quotas SET status=$3, updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING id', [tenantId, id, status]);
  if (!rows.length) throw new CrmError('Cota não encontrada.', 404);
}

export async function deleteQuota(tenantId: string, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM consortium_quotas WHERE tenant_id = $1 AND id = $2 RETURNING id', [tenantId, id]);
  if (!rows.length) throw new CrmError('Cota não encontrada.', 404);
}

export type QuotaDashboard = {
  open: number; contracted: number; lost: number; openCredit: number; contractedCredit: number; avgInstallment: number | null;
  returnsToday: number; returnsOverdue: number; avgBidPct: number | null; avgMonths: number | null; contemplated: number; byStage: { label: string; value: number }[]; bySegment: { label: string; value: number }[];
  months: { key: string; label: string; quotas: number }[]; upcoming: { id: string; client: string; plan: string; date: string; overdue: boolean }[];
};
const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const today = `(now() AT TIME ZONE 'America/Sao_Paulo')::date`;

export async function quotaDashboard(tenantId: string): Promise<QuotaDashboard> {
  const open = `('${openQuotaStatuses.join("','")}')`;
  const [t] = await query<Record<string, string | number | null>>(
    `SELECT count(*) FILTER (WHERE status IN ${open})::int AS open,
            count(*) FILTER (WHERE status = 'contracted')::int AS contracted,
            count(*) FILTER (WHERE status = 'lost')::int AS lost,
            COALESCE(sum(credit_cents) FILTER (WHERE status IN ${open}), 0)::text AS open_credit,
            COALESCE(sum(credit_cents) FILTER (WHERE status = 'contracted'), 0)::text AS contracted_credit,
            avg(installment_cents) FILTER (WHERE status IN ${open} AND installment_cents > 0)::text AS avg_installment,
            count(*) FILTER (WHERE status IN ${open} AND next_return = ${today})::int AS returns_today,
            count(*) FILTER (WHERE status IN ${open} AND next_return < ${today})::int AS returns_overdue
       FROM consortium_quotas WHERE tenant_id = $1`, [tenantId]);
  const stages = await query<{ status: string; n: number }>(`SELECT status, count(*)::int AS n FROM consortium_quotas WHERE tenant_id = $1 GROUP BY status`, [tenantId]);
  const segments = await query<{ segment: string; credit: string }>(
    `SELECT segment, COALESCE(sum(credit_cents), 0)::text AS credit FROM consortium_quotas WHERE tenant_id = $1 AND status NOT IN ('lost') GROUP BY segment ORDER BY sum(credit_cents) DESC NULLS LAST`, [tenantId]);
  const months = await query<{ key: string; month: number; quotas: number }>(
    `WITH m AS (SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') - interval '5 months', date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo'), interval '1 month') AS month)
     SELECT to_char(m.month, 'YYYY-MM') AS key, extract(month FROM m.month)::int AS month,
            (SELECT count(*)::int FROM consortium_quotas x WHERE x.tenant_id = $1 AND date_trunc('month', x.created_at AT TIME ZONE 'America/Sao_Paulo') = m.month) AS quotas
       FROM m ORDER BY m.month`, [tenantId]);
  const upcoming = await query<{ id: string; client: string; plan: string; date: string; overdue: boolean }>(
    `SELECT q.id, c.name AS client, q.plan, to_char(q.next_return, 'DD/MM/YYYY') AS date, q.next_return < ${today} AS overdue
       FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id
      WHERE q.tenant_id = $1 AND q.status IN ${open} AND q.next_return IS NOT NULL ORDER BY q.next_return, q.id LIMIT 6`, [tenantId]);
  const history = await contemplationHistory(tenantId);
  const count = (status: string) => stages.find(row => row.status === status)?.n ?? 0;
  return {
    open: Number(t.open), contracted: Number(t.contracted), lost: Number(t.lost), openCredit: Number(t.open_credit), contractedCredit: Number(t.contracted_credit),
    avgBidPct: history.length ? history.reduce((s, p) => s + p.bidPct, 0) / history.length : null,
    avgMonths: history.length ? history.reduce((s, p) => s + p.months, 0) / history.length : null,
    contemplated: history.length,
    avgInstallment: t.avg_installment === null ? null : Math.round(Number(t.avg_installment)), returnsToday: Number(t.returns_today), returnsOverdue: Number(t.returns_overdue),
    byStage: (['new', 'simulated', 'proposal', 'negotiating', 'contemplated', 'contracted'] as const).map(status => ({ label: quotaStatuses[status], value: count(status) })),
    bySegment: segments.map(row => ({ label: quotaSegments[row.segment as keyof typeof quotaSegments] ?? row.segment, value: Number(row.credit) })),
    months: months.map(row => ({ key: row.key, label: monthNames[row.month - 1], quotas: row.quotas })),
    upcoming,
  };
}

// Contemplações já registradas: lance (% da carta) e meses entre o cadastro e a contemplação.
export async function contemplationHistory(tenantId: string) {
  const rows = await query<{ bid_pct: string; months: string }>(
    `SELECT round(bid_cents::numeric / credit_cents * 100, 1)::text AS bid_pct,
            greatest(1, round((contemplation_date - (created_at AT TIME ZONE 'America/Sao_Paulo')::date) / 30.44))::text AS months
       FROM consortium_quotas
      WHERE tenant_id = $1 AND status IN ('contemplated', 'contracted') AND bid_cents > 0 AND credit_cents > 0 AND contemplation_date IS NOT NULL
      ORDER BY contemplation_date DESC LIMIT 200`, [tenantId]);
  return rows.map(row => ({ bidPct: Number(row.bid_pct), months: Number(row.months) }));
}
