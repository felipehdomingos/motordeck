import { randomBytes } from 'node:crypto';
import { CrmError } from './crm';
import { dealStages } from './deals-format';
import { query } from './postgres';

export type Deal = { id: string; clientId: string; clientName: string; clientPhone: string; interest: string; stage: string; valueCents: number | null; nextReturn: string | null; lostReason: string; seller: string; notes: string; createdAt: string };
type Row = { id: string; client_id: string; client_name: string; client_phone: string; interest: string; stage: string; value_cents: string | null; next_return: string | null; lost_reason: string; seller: string; notes: string; created_at: string };

const toDeal = (r: Row): Deal => ({ id: r.id, clientId: r.client_id, clientName: r.client_name, clientPhone: r.client_phone, interest: r.interest, stage: r.stage, valueCents: r.value_cents === null ? null : Number(r.value_cents), nextReturn: r.next_return, lostReason: r.lost_reason, seller: r.seller, notes: r.notes, createdAt: r.created_at });
const select = `SELECT d.id, d.client_id, c.name AS client_name, c.phone AS client_phone, d.interest, d.stage, d.value_cents, to_char(d.next_return, 'YYYY-MM-DD') AS next_return, d.lost_reason, d.seller, d.notes, d.created_at
  FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id`;
const text = (value: unknown, max: number, label: string) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length > max) throw new CrmError(`${label} passou de ${max} caracteres.`);
  return v;
};
const isStage = (value: unknown): value is keyof typeof dealStages => typeof value === 'string' && Object.hasOwn(dealStages, value);

export async function listDeals(tenantId: string) {
  return (await query<Row>(`${select} WHERE d.tenant_id = $1 ORDER BY d.created_at DESC, d.id LIMIT 1000`, [tenantId])).map(toDeal);
}

export async function saveDeal(tenantId: string, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' ? input.clientId : '';
  if (!(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Escolha o cliente da negociação.', 404);
  const stage = isStage(input.stage) ? input.stage : 'new';
  const value = input.valueCents === null || input.valueCents === undefined || input.valueCents === '' ? null : Number(input.valueCents);
  if (value !== null && (!Number.isInteger(value) || value < 0 || value > 100_000_000_00)) throw new CrmError('Valor inválido.');
  const nextReturn = typeof input.nextReturn === 'string' && input.nextReturn ? input.nextReturn : null;
  if (nextReturn && !/^\d{4}-\d{2}-\d{2}$/.test(nextReturn)) throw new CrmError('Data de retorno inválida.');
  const values = [clientId, text(input.interest, 160, 'Veículo de interesse'), stage, value, nextReturn, stage === 'lost' ? text(input.lostReason, 200, 'Motivo da perda') : '', text(input.notes, 3000, 'Observações'), text(input.seller, 120, 'Responsável')];
  const cols = ['client_id', 'interest', 'stage', 'value_cents', 'next_return', 'lost_reason', 'notes', 'seller'];
  if (typeof input.id === 'string' && input.id) {
    const rows = await query<{ id: string }>(`UPDATE vehicle_deals SET ${cols.map((c, i) => `${c}=$${i + 3}`).join(', ')}, updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING id`, [tenantId, input.id, ...values]);
    if (!rows.length) throw new CrmError('Negociação não encontrada.', 404);
    return rows[0].id;
  }
  const id = randomBytes(12).toString('hex');
  await query(`INSERT INTO vehicle_deals (id, tenant_id, ${cols.join(', ')}) VALUES ($1, $2, ${cols.map((_, i) => `$${i + 3}`).join(', ')})`, [id, tenantId, ...values]);
  return id;
}

export async function moveDeal(tenantId: string, id: string, stage: unknown) {
  if (!isStage(stage)) throw new CrmError('Etapa inválida.');
  const rows = await query<{ id: string }>(`UPDATE vehicle_deals SET stage=$3, lost_reason=CASE WHEN $3='lost' THEN lost_reason ELSE '' END, updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING id`, [tenantId, id, stage]);
  if (!rows.length) throw new CrmError('Negociação não encontrada.', 404);
}

export async function deleteDeal(tenantId: string, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM vehicle_deals WHERE tenant_id=$1 AND id=$2 RETURNING id', [tenantId, id]);
  if (!rows.length) throw new CrmError('Negociação não encontrada.', 404);
}
