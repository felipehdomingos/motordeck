import { CrmError } from './crm';
import { cleanCents, cleanDate, cleanText, newId, todayBr } from './clean';
import type { AreaId } from './areas';
import { commissionAmount, commissionStatuses } from './commissions-format';
import { query } from './postgres';

export type Commission = { id: string; clientId: string | null; clientName: string; seller: string; description: string; baseCents: number; percentBp: number; amountCents: number; status: string; paidAt: string | null; financeEntryId: string | null; notes: string };
type Row = { id: string; client_id: string | null; client_name: string | null; seller: string; description: string; base_cents: string; percent_bp: number; amount_cents: string; status: string; paid_at: string | null; finance_entry_id: string | null; notes: string };
const toCommission = (r: Row): Commission => ({ id: r.id, clientId: r.client_id, clientName: r.client_name ?? '', seller: r.seller, description: r.description, baseCents: Number(r.base_cents), percentBp: r.percent_bp, amountCents: Number(r.amount_cents), status: r.status, paidAt: r.paid_at, financeEntryId: r.finance_entry_id, notes: r.notes });
const select = `SELECT m.id, m.client_id, c.name AS client_name, m.seller, m.description, m.base_cents, m.percent_bp, m.amount_cents, m.status, to_char(m.paid_at, 'YYYY-MM-DD') AS paid_at, m.finance_entry_id, m.notes
  FROM commissions m LEFT JOIN crm_clients c ON c.id = m.client_id`;

export type CommissionList = { items: Commission[]; totals: { pending: number; approved: number; paidMonth: number }; bySeller: { seller: string; open: number; paid: number }[] };

export async function listCommissions(tenantId: string, area: AreaId, status = ''): Promise<CommissionList> {
  const items = (await query<Row>(`${select} WHERE m.tenant_id = $1 AND m.area = $2 AND ($3 = '' OR m.status = $3) ORDER BY m.created_at DESC, m.id LIMIT 500`, [tenantId, area, Object.hasOwn(commissionStatuses, status) ? status : ''])).map(toCommission);
  const [t] = await query<Record<string, string>>(
    `SELECT COALESCE(sum(amount_cents) FILTER (WHERE status = 'pending'), 0)::text AS pending,
            COALESCE(sum(amount_cents) FILTER (WHERE status = 'approved'), 0)::text AS approved,
            COALESCE(sum(amount_cents) FILTER (WHERE status = 'paid' AND paid_at >= date_trunc('month', $3::date)), 0)::text AS paid_month
       FROM commissions WHERE tenant_id = $1 AND area = $2`, [tenantId, area, todayBr()]);
  const sellers = await query<{ seller: string; open: string; paid: string }>(
    `SELECT seller, COALESCE(sum(amount_cents) FILTER (WHERE status <> 'paid'), 0)::text AS open, COALESCE(sum(amount_cents) FILTER (WHERE status = 'paid'), 0)::text AS paid
       FROM commissions WHERE tenant_id = $1 AND area = $2 GROUP BY seller ORDER BY sum(amount_cents) DESC, seller LIMIT 20`, [tenantId, area]);
  return { items, totals: { pending: Number(t.pending), approved: Number(t.approved), paidMonth: Number(t.paid_month) }, bySeller: sellers.map(s => ({ seller: s.seller, open: Number(s.open), paid: Number(s.paid) })) };
}

export async function saveCommission(tenantId: string, area: AreaId, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' && input.clientId ? input.clientId : null;
  if (clientId && !(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Cliente não encontrado.', 404);
  const base = cleanCents(input.baseCents, 'Valor base', true) as number;
  const bp = Number(input.percentBp);
  if (!Number.isInteger(bp) || bp < 0 || bp > 10000) throw new CrmError('Percentual inválido (0 a 100%).');
  const values = [clientId, cleanText(input.seller, 120, 'Vendedor', true), cleanText(input.description, 160, 'Descrição', true), base, bp, commissionAmount(base, bp), cleanText(input.notes, 1000, 'Observações')];
  const cols = ['client_id', 'seller', 'description', 'base_cents', 'percent_bp', 'amount_cents', 'notes'];
  if (typeof input.id === 'string' && input.id) {
    const rows = await query<{ id: string }>(`UPDATE commissions SET ${cols.map((c, i) => `${c}=$${i + 4}`).join(', ')}, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND id=$3 AND status <> 'paid' RETURNING id`, [tenantId, area, input.id, ...values]);
    if (!rows.length) throw new CrmError('Comissão não encontrada ou já paga.', 404);
    return rows[0].id;
  }
  const id = newId();
  await query(`INSERT INTO commissions (id, tenant_id, area, ${cols.join(', ')}) VALUES ($1, $2, $3, ${cols.map((_, i) => `$${i + 4}`).join(', ')})`, [id, tenantId, area, ...values]);
  return id;
}

// Aprovar, pagar ou voltar para pendente. Ao pagar, baixa também a conta a pagar vinculada.
export async function setCommissionStatus(tenantId: string, area: AreaId, id: string, status: unknown, paidAt?: unknown) {
  if (typeof status !== 'string' || !Object.hasOwn(commissionStatuses, status)) throw new CrmError('Situação inválida.');
  const date = status === 'paid' ? (cleanDate(paidAt, 'Data do pagamento') ?? todayBr()) : null;
  const rows = await query<{ finance_entry_id: string | null }>('UPDATE commissions SET status=$4, paid_at=$5, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING finance_entry_id', [tenantId, area, id, status, date]);
  if (!rows.length) throw new CrmError('Comissão não encontrada.', 404);
  if (rows[0].finance_entry_id) await query('UPDATE finance_entries SET paid_at=$3, paid_cents=NULL, updated_at=now() WHERE tenant_id=$1 AND id=$2', [tenantId, rows[0].finance_entry_id, date]);
}

// Cria a conta a pagar da comissão (uma só vez).
export async function commissionToPayable(tenantId: string, area: AreaId, id: string, dueDate: unknown) {
  const due = cleanDate(dueDate, 'Vencimento', true);
  const [m] = await query<{ seller: string; description: string; amount_cents: string; finance_entry_id: string | null; client_id: string | null; status: string }>('SELECT seller, description, amount_cents, finance_entry_id, client_id, status FROM commissions WHERE tenant_id=$1 AND area=$2 AND id=$3', [tenantId, area, id]);
  if (!m) throw new CrmError('Comissão não encontrada.', 404);
  if (m.finance_entry_id) throw new CrmError('Esta comissão já está em contas a pagar.', 409);
  if (m.status === 'paid') throw new CrmError('Esta comissão já foi paga.', 409);
  if (Number(m.amount_cents) <= 0) throw new CrmError('A comissão está com valor zero.');
  const entryId = newId();
  await query(`INSERT INTO finance_entries (id, tenant_id, area, kind, description, party, client_id, category, amount_cents, due_date) VALUES ($1,$2,$3,'payable',$4,$5,$6,'Comissão',$7,$8)`, [entryId, tenantId, area, `Comissão: ${m.description}`.slice(0, 160), m.seller, m.client_id, m.amount_cents, due]);
  await query('UPDATE commissions SET finance_entry_id=$4, status=CASE WHEN status=\'pending\' THEN \'approved\' ELSE status END, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND id=$3', [tenantId, area, id, entryId]);
}

export async function deleteCommission(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>(`DELETE FROM commissions WHERE tenant_id=$1 AND area=$2 AND id=$3 AND status <> 'paid' RETURNING id`, [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Comissão não encontrada ou já paga.', 404);
}
