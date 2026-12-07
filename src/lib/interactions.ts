import { CrmError } from './crm';
import { cleanText, newId } from './clean';
import type { AreaId } from './areas';
import { channels } from './interactions-format';
import { query } from './postgres';

export type Interaction = { id: string; clientId: string; clientName: string; clientPhone: string; channel: string; note: string; author: string; createdAt: string };
type Row = { id: string; client_id: string; client_name: string; client_phone: string; channel: string; note: string; author: string; created_at: string };

export async function listInteractions(tenantId: string, area: AreaId, clientId = ''): Promise<Interaction[]> {
  const rows = await query<Row>(
    `SELECT i.id, i.client_id, c.name AS client_name, c.phone AS client_phone, i.channel, i.note, i.author, i.created_at
       FROM crm_interactions i JOIN crm_clients c ON c.id = i.client_id
      WHERE i.tenant_id = $1 AND i.area = $2 AND ($3 = '' OR i.client_id = $3) ORDER BY i.created_at DESC, i.id LIMIT 200`, [tenantId, area, clientId]);
  return rows.map(r => ({ id: r.id, clientId: r.client_id, clientName: r.client_name, clientPhone: r.client_phone, channel: r.channel, note: r.note, author: r.author, createdAt: r.created_at }));
}

export async function saveInteraction(tenantId: string, area: AreaId, author: string, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' ? input.clientId : '';
  if (!(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Escolha o cliente do atendimento.', 404);
  const channel = typeof input.channel === 'string' && Object.hasOwn(channels, input.channel) ? input.channel : 'other';
  const id = newId();
  await query('INSERT INTO crm_interactions (id, tenant_id, area, client_id, channel, note, author) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, tenantId, area, clientId, channel, cleanText(input.note, 2000, 'Anotação', true), author.slice(0, 120)]);
  return id;
}

export async function deleteInteraction(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM crm_interactions WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id', [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Atendimento não encontrado.', 404);
}
