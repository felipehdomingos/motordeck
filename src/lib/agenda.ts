import { CrmError } from './crm';
import { cleanDate, cleanText, newId, todayBr } from './clean';
import { areas, type AreaId } from './areas';
import { query } from './postgres';

export type AgendaItem = { id: string; source: 'task' | 'deal' | 'quota' | 'proposal'; title: string; client: string; date: string; href: string | null; overdue: boolean };
export type StaleItem = { id: string; client: string; stage: string; days: number; href: string };
export type Agenda = { items: AgendaItem[]; stale: StaleItem[]; staleDays: number };
export const STALE_DAYS = 7;

type Raw = { id: string; title: string; client: string; date: string };

// Tudo o que tem data da área num lugar só: tarefas, retornos do funil, propostas perto de vencer. Mais os cartões parados.
export async function loadAgenda(tenantId: string, area: AreaId): Promise<Agenda> {
  const today = todayBr();
  const base = areas[area].base;
  const tasks = await query<Raw>(`SELECT t.id, t.title, COALESCE(c.name, '') AS client, to_char(t.due_date, 'YYYY-MM-DD') AS date FROM crm_tasks t LEFT JOIN crm_clients c ON c.id = t.client_id WHERE t.tenant_id = $1 AND t.area = $2 AND t.done_at IS NULL ORDER BY t.due_date LIMIT 300`, [tenantId, area]);
  const proposals = await query<Raw>(`SELECT p.id, p.title, c.name AS client, to_char(p.valid_until, 'YYYY-MM-DD') AS date FROM crm_proposals p JOIN crm_clients c ON c.id = p.client_id WHERE p.tenant_id = $1 AND p.area = $2 AND p.status = 'sent' AND p.valid_until IS NOT NULL LIMIT 300`, [tenantId, area]);
  const items: AgendaItem[] = [
    ...tasks.map(r => ({ id: r.id, source: 'task' as const, title: r.title, client: r.client, date: r.date, href: null })),
    ...proposals.map(r => ({ id: r.id, source: 'proposal' as const, title: `Proposta vence: ${r.title}`, client: r.client, date: r.date, href: `${base}/propostas` })),
  ].map(item => ({ ...item, overdue: item.date < today }));
  let stale: StaleItem[];
  if (area === 'vehicles') {
    const returns = await query<Raw>(`SELECT d.id, COALESCE(NULLIF(d.interest, ''), 'Negociação') AS title, c.name AS client, to_char(d.next_return, 'YYYY-MM-DD') AS date FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 AND d.stage NOT IN ('won', 'lost') AND d.next_return IS NOT NULL LIMIT 300`, [tenantId]);
    items.push(...returns.map(r => ({ id: r.id, source: 'deal' as const, title: `Retorno: ${r.title}`, client: r.client, date: r.date, href: `${base}/funil`, overdue: r.date < today })));
    stale = (await query<{ id: string; client: string; stage: string; days: number }>(`SELECT d.id, c.name AS client, d.stage, ($2::date - d.updated_at::date)::int AS days FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 AND d.stage IN ('new', 'visit', 'proposal', 'negotiating') AND d.updated_at::date <= $2::date - ${STALE_DAYS} ORDER BY d.updated_at LIMIT 20`, [tenantId, today])).map(r => ({ ...r, href: `${base}/funil` }));
  } else {
    const returns = await query<Raw>(`SELECT q.id, COALESCE(NULLIF(q.plan, ''), 'Cota') AS title, c.name AS client, to_char(q.next_return, 'YYYY-MM-DD') AS date FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 AND q.status NOT IN ('contracted', 'lost') AND q.next_return IS NOT NULL LIMIT 300`, [tenantId]);
    items.push(...returns.map(r => ({ id: r.id, source: 'quota' as const, title: `Retorno: ${r.title}`, client: r.client, date: r.date, href: `${base}/cotas`, overdue: r.date < today })));
    stale = (await query<{ id: string; client: string; stage: string; days: number }>(`SELECT q.id, c.name AS client, q.status AS stage, ($2::date - q.updated_at::date)::int AS days FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 AND q.status IN ('new', 'simulated', 'proposal', 'negotiating') AND q.updated_at::date <= $2::date - ${STALE_DAYS} ORDER BY q.updated_at LIMIT 20`, [tenantId, today])).map(r => ({ ...r, href: `${base}/funil` }));
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return { items, stale, staleDays: STALE_DAYS };
}

export async function saveTask(tenantId: string, area: AreaId, input: Record<string, unknown>) {
  const clientId = typeof input.clientId === 'string' && input.clientId ? input.clientId : null;
  if (clientId && !(await query('SELECT 1 FROM crm_clients WHERE tenant_id = $1 AND id = $2', [tenantId, clientId])).length) throw new CrmError('Cliente não encontrado.', 404);
  const id = newId();
  await query('INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, notes) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, tenantId, area, clientId, cleanText(input.title, 160, 'Tarefa', true), cleanDate(input.dueDate, 'Data', true), cleanText(input.notes, 1000, 'Observações')]);
  return id;
}

export async function completeTask(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>('UPDATE crm_tasks SET done_at = now() WHERE tenant_id=$1 AND area=$2 AND id=$3 AND done_at IS NULL RETURNING id', [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Tarefa não encontrada.', 404);
}

export async function deleteTask(tenantId: string, area: AreaId, id: string) {
  const rows = await query<{ id: string }>('DELETE FROM crm_tasks WHERE tenant_id=$1 AND area=$2 AND id=$3 RETURNING id', [tenantId, area, id]);
  if (!rows.length) throw new CrmError('Tarefa não encontrada.', 404);
}
