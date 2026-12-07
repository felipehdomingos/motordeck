import type { AreaId } from './areas';
import { query } from './postgres';

export async function listTeam(tenantId: string): Promise<string[]> {
  return (await query<{ name: string }>('SELECT name FROM admin_users WHERE tenant_id = $1 AND active ORDER BY lower(name) LIMIT 100', [tenantId])).map(r => r.name);
}

export type TeamRow = { seller: string; open: number; won: number; wonCents: number; commissionOpenCents: number; commissionPaidCents: number };
export type TeamStats = { rows: TeamRow[]; unassigned: number };

// Desempenho por responsável: cartões abertos, fechados e valor, mais as comissões. "Sem responsável" fica à parte.
export async function teamStats(tenantId: string, area: AreaId): Promise<TeamStats> {
  const cards = await query<{ seller: string; open: number; won: number; won_cents: string }>(area === 'vehicles'
    ? `SELECT seller, count(*) FILTER (WHERE stage IN ('new','visit','proposal','negotiating'))::int AS open, count(*) FILTER (WHERE stage = 'won')::int AS won, COALESCE(sum(value_cents) FILTER (WHERE stage = 'won'), 0)::text AS won_cents FROM vehicle_deals WHERE tenant_id = $1 AND seller <> '' GROUP BY seller`
    : `SELECT seller, count(*) FILTER (WHERE status IN ('new','simulated','proposal','negotiating','contemplated'))::int AS open, count(*) FILTER (WHERE status = 'contracted')::int AS won, COALESCE(sum(credit_cents) FILTER (WHERE status = 'contracted'), 0)::text AS won_cents FROM consortium_quotas WHERE tenant_id = $1 AND seller <> '' GROUP BY seller`, [tenantId]);
  const [un] = await query<{ n: number }>(area === 'vehicles'
    ? `SELECT count(*)::int AS n FROM vehicle_deals WHERE tenant_id = $1 AND seller = '' AND stage IN ('new','visit','proposal','negotiating')`
    : `SELECT count(*)::int AS n FROM consortium_quotas WHERE tenant_id = $1 AND seller = '' AND status IN ('new','simulated','proposal','negotiating','contemplated')`, [tenantId]);
  const comm = await query<{ seller: string; open: string; paid: string }>(`SELECT seller, COALESCE(sum(amount_cents) FILTER (WHERE status <> 'paid'), 0)::text AS open, COALESCE(sum(amount_cents) FILTER (WHERE status = 'paid'), 0)::text AS paid FROM commissions WHERE tenant_id = $1 AND area = $2 GROUP BY seller`, [tenantId, area]);
  const names = new Set([...cards.map(c => c.seller), ...comm.map(c => c.seller), ...await listTeam(tenantId)]);
  const rows = [...names].map(seller => {
    const c = cards.find(x => x.seller === seller), m = comm.find(x => x.seller === seller);
    return { seller, open: c?.open ?? 0, won: c?.won ?? 0, wonCents: Number(c?.won_cents ?? 0), commissionOpenCents: Number(m?.open ?? 0), commissionPaidCents: Number(m?.paid ?? 0) };
  }).sort((a, b) => b.wonCents - a.wonCents || b.open - a.open || a.seller.localeCompare(b.seller));
  return { rows, unassigned: un?.n ?? 0 };
}
