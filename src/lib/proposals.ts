import { CrmError } from './crm';
import { cleanCents, cleanDate, cleanText, newId } from './clean';
import type { AreaId } from './areas';
import { proposalStatuses } from './proposals-format';
import { query } from './postgres';

export type Proposal = { id: string; clientId: string; clientName: string; clientPhone: string; title: string; description: string; valueCents: number | null; validUntil: string | null; status: string; notes: string; createdAt: string };
type Row = { id: string; client_id: string; client_name: string; client_phone: string; title: string; description: string; value_cents: string | null; valid_until: string | null; status: string; notes: string; created_at: string };
const toProposal = (r: Row): Proposal => ({ id: r.id, clientId: r.client_id, clientName: r.client_name, clientPhone: r.client_phone, title: r.title, description: r.description, valueCents: r.value_cents === null ? null : Number(r.value_cents), validUntil: r.valid_until, status: r.status, notes: r.notes, createdAt: r.created_at });
const select = `SELECT p.id, p.client_id, c.name AS client_name, c.phone AS client_phone, p.title, p.description, p.value_cents, to_char(p.valid_until, 'YYYY-MM-DD') AS valid_until, p.status, p.notes, p.created_at
  FROM crm_proposals p JOIN crm_clients c ON c.id = p.client_id`;

export async function listProposals(tenantId: string, area: AreaId, status = '') {
  const rows = await query<Row>(`${select} WHERE p.tenant_id = $1 AND p.area = $2 AND ($3 = '' OR p.status = $3) ORDER BY p.created_at DESC, p.id LIMIT 500`, [tenantId, area, Object.hasOwn(proposalStatuses, status) ? status : '']);
  return rows.map(toProposal);
}

export async function saveProposal(tenantId: string, area: AreaId, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' ? input.clientId : '';
  if (!(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Escolha o cliente da proposta.', 404);
  const status = typeof input.status === 'string' && Object.hasOwn(proposalStatuses, input.status) ? input.status : 'draft';
  const values = [clientId, cleanText(input.title, 160, 'Título', true), cleanText(input.description, 3000, 'Descrição'), cleanCents(input.valueCents, 'Valor'), cleanDate(input.validUntil, 'Validade'), status, cleanText(input.notes, 3000, 'Observações')];
  const cols = ['client_id', 'title', 'description', 'value_cents', 'valid_until', 'status', 'notes'];
  if (typeof input.id === 'string' && input.id) {
    const rows = await query<{ id: string }>(`UPDATE crm_proposals SET ${cols.map((c, i) => `${c}=$${i + 4}`).join(', ')}, updated_at=now() WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id`, [tenantId, area, input.id, ...values]);
    if (!rows.length) throw new CrmError('Proposta não encontrada.', 404);
    return rows[0].id;
  }
  const id = newId();
  await query(`INSERT INTO crm_proposals (id, tenant_id, area, ${cols.join(', ')}) VALUES ($1, $2, $3, ${cols.map((_, i) => `$${i + 4}`).join(', ')})`, [id, tenantId, area, ...values]);
  return id;
}

export async function deleteProposal(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM crm_proposals WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id', [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Proposta não encontrada.', 404);
}
