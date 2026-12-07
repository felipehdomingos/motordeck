import { areas, type AreaId } from './areas';
import { query } from './postgres';

export type PortfolioRow = { id: string; clientId: string; client: string; phone: string; title: string; detail: string; valueCents: number | null; since: string };
export type Portfolio = { rows: PortfolioRow[]; clients: number; totalCents: number };

// Carteira = quem já fechou negócio na área: negociações vendidas (veículos) e cotas contratadas ou contempladas (consórcio).
export async function loadPortfolio(tenantId: string, area: AreaId): Promise<Portfolio> {
  type Raw = { id: string; client_id: string; client: string; phone: string; title: string; detail: string; value: string | null; since: string };
  const raw = area === 'vehicles'
    ? await query<Raw>(`SELECT d.id, c.id AS client_id, c.name AS client, c.phone, COALESCE(NULLIF(d.interest, ''), 'Negociação') AS title, '' AS detail, d.value_cents AS value, to_char(d.updated_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS since
        FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 AND d.stage = 'won' AND NOT c.archived ORDER BY d.updated_at DESC LIMIT 500`, [tenantId])
    : await query<Raw>(`SELECT q.id, c.id AS client_id, c.name AS client, c.phone, COALESCE(NULLIF(q.plan, ''), 'Cota') AS title, concat_ws(' · ', NULLIF(q.administrator, ''), NULLIF('grupo ' || q.group_code, 'grupo ')) AS detail, q.credit_cents AS value, to_char(q.updated_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS since
        FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 AND q.status IN ('contracted', 'contemplated') AND NOT c.archived ORDER BY q.updated_at DESC LIMIT 500`, [tenantId]);
  const rows = raw.map(r => ({ id: r.id, clientId: r.client_id, client: r.client, phone: r.phone, title: r.title, detail: r.detail, valueCents: r.value === null ? null : Number(r.value), since: r.since }));
  return { rows, clients: new Set(rows.map(r => r.clientId)).size, totalCents: rows.reduce((sum, r) => sum + (r.valueCents ?? 0), 0) };
}
export const portfolioLabel = (area: AreaId) => area === 'vehicles' ? 'Veículos vendidos' : 'Cotas contratadas ou contempladas';
export const areaBase = (area: AreaId) => areas[area].base;
