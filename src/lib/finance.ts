import { CrmError } from './crm';
import { cleanCents, cleanDate, cleanText, newId, todayBr } from './clean';
import type { AreaId } from './areas';
import { financeStatuses, type FinanceKind } from './finance-format';
import { query } from './postgres';

export type Entry = { id: string; kind: FinanceKind; description: string; party: string; clientId: string | null; clientName: string; category: string; amountCents: number; dueDate: string; paidAt: string | null; paidCents: number | null; status: 'open' | 'overdue' | 'paid'; notes: string };
type Row = { id: string; kind: FinanceKind; description: string; party: string; client_id: string | null; client_name: string | null; category: string; amount_cents: string; due_date: string; paid_at: string | null; paid_cents: string | null; notes: string };
const toEntry = (r: Row, today: string): Entry => ({
  id: r.id, kind: r.kind, description: r.description, party: r.party, clientId: r.client_id, clientName: r.client_name ?? '', category: r.category, amountCents: Number(r.amount_cents),
  dueDate: r.due_date, paidAt: r.paid_at, paidCents: r.paid_cents === null ? null : Number(r.paid_cents), status: r.paid_at ? 'paid' : r.due_date < today ? 'overdue' : 'open', notes: r.notes,
});
const select = `SELECT f.id, f.kind, f.description, f.party, f.client_id, c.name AS client_name, f.category, f.amount_cents, to_char(f.due_date, 'YYYY-MM-DD') AS due_date, to_char(f.paid_at, 'YYYY-MM-DD') AS paid_at, f.paid_cents, f.notes
  FROM finance_entries f LEFT JOIN crm_clients c ON c.id = f.client_id`;
const like = (q: string) => `%${q.replace(/[\\%_]/g, m => '\\' + m)}%`;

export type FinanceList = { items: Entry[]; totals: { open: number; overdue: number; paidMonth: number; dueWeek: number } };

export async function listEntries(tenantId: string, area: AreaId, kind: FinanceKind, q = '', status = ''): Promise<FinanceList> {
  const today = todayBr();
  const term = q.trim().slice(0, 120);
  const rows = await query<Row>(
    `${select} WHERE f.tenant_id = $1 AND f.area = $2 AND f.kind = $3
       AND ($4 = '' OR f.description ILIKE $5 OR f.party ILIKE $5 OR c.name ILIKE $5)
       AND ($6 = '' OR ($6 = 'paid' AND f.paid_at IS NOT NULL) OR ($6 = 'open' AND f.paid_at IS NULL AND f.due_date >= $7::date) OR ($6 = 'overdue' AND f.paid_at IS NULL AND f.due_date < $7::date))
     ORDER BY (f.paid_at IS NOT NULL), f.due_date, f.id LIMIT 1000`, [tenantId, area, kind, term, like(term), Object.hasOwn(financeStatuses, status) ? status : '', today]);
  // Totais da área inteira (não só do filtro): em aberto, vencido, vence em 7 dias e quitado no mês.
  const [t] = await query<Record<string, string>>(
    `SELECT COALESCE(sum(amount_cents) FILTER (WHERE paid_at IS NULL), 0)::text AS open,
            COALESCE(sum(amount_cents) FILTER (WHERE paid_at IS NULL AND due_date < $4::date), 0)::text AS overdue,
            COALESCE(sum(amount_cents) FILTER (WHERE paid_at IS NULL AND due_date BETWEEN $4::date AND $4::date + 7), 0)::text AS due_week,
            COALESCE(sum(COALESCE(paid_cents, amount_cents)) FILTER (WHERE paid_at >= date_trunc('month', $4::date)), 0)::text AS paid_month
       FROM finance_entries WHERE tenant_id = $1 AND area = $2 AND kind = $3`, [tenantId, area, kind, today]);
  return { items: rows.map(r => toEntry(r, today)), totals: { open: Number(t.open), overdue: Number(t.overdue), dueWeek: Number(t.due_week), paidMonth: Number(t.paid_month) } };
}

export async function saveEntry(tenantId: string, area: AreaId, kind: FinanceKind, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' && input.clientId ? input.clientId : null;
  if (clientId && !(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Cliente não encontrado.', 404);
  const amount = cleanCents(input.amountCents, 'Valor', true);
  if (!amount) throw new CrmError('O valor deve ser maior que zero.');
  const values = [cleanText(input.description, 160, 'Descrição', true), cleanText(input.party, 120, kind === 'payable' ? 'Fornecedor' : 'Pagador'), clientId, cleanText(input.category, 60, 'Categoria'), amount, cleanDate(input.dueDate, 'Vencimento', true), cleanText(input.notes, 1000, 'Observações')];
  const cols = ['description', 'party', 'client_id', 'category', 'amount_cents', 'due_date', 'notes'];
  if (typeof input.id === 'string' && input.id) {
    const rows = await query<{ id: string }>(`UPDATE finance_entries SET ${cols.map((c, i) => `${c}=$${i + 5}`).join(', ')}, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND kind=$3 AND id=$4 RETURNING id`, [tenantId, area, kind, input.id, ...values]);
    if (!rows.length) throw new CrmError('Lançamento não encontrado.', 404);
    return rows[0].id;
  }
  const id = newId();
  await query(`INSERT INTO finance_entries (id, tenant_id, area, kind, ${cols.join(', ')}) VALUES ($1, $2, $3, $4, ${cols.map((_, i) => `$${i + 5}`).join(', ')})`, [id, tenantId, area, kind, ...values]);
  return id;
}

// Baixa (paga/recebe) ou reabre. Sem data informada, vale hoje; sem valor, vale o valor cheio.
export async function settleEntry(tenantId: string, area: AreaId, id: string, input: { paid: boolean; paidAt?: unknown; paidCents?: unknown }) {
  const paidAt = input.paid ? (cleanDate(input.paidAt, 'Data da baixa') ?? todayBr()) : null;
  const paidCents = input.paid ? cleanCents(input.paidCents, 'Valor da baixa') : null;
  const rows = await query<{ id: string }>('UPDATE finance_entries SET paid_at=$4, paid_cents=$5, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id', [tenantId, area, id, paidAt, paidCents]);
  if (!rows.length) throw new CrmError('Lançamento não encontrado.', 404);
}

export async function deleteEntry(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM finance_entries WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id', [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Lançamento não encontrado.', 404);
}
