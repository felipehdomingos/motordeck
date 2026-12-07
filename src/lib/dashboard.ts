import { query } from './postgres';

export type Slice = { label: string; value: number; hint?: string };
export type RecentVehicle = { slug: string; title: string; detail: string; status: string; price: number | null };
export type VehicleMonth = { key: string; label: string; vehicles: number };
export type VehicleDashboard = {
  vehicles: number; available: number; reserved: number; sold: number; drafts: number; staleDrafts: number;
  stockValue: number; fipeGapPct: number | null; withOwner: number; intermediaryWithoutOwner: number;
  recentVehicles: RecentVehicle[]; months: VehicleMonth[]; byStatus: Slice[]; byBrand: Slice[]; byPrice: Slice[];
};
export type ClientMonth = { key: string; label: string; clients: number };
export type ClientDashboard = {
  clients: number; newClients30: number; withVehicle: number; withConsortium: number; withBoth: number; withoutInterest: number;
  months: ClientMonth[]; bySource: Slice[];
};

export const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const num = (value: unknown) => Number(value ?? 0);
const open = `(NOT draft AND details->>'status' IN ('Disponível', 'Reservado'))`;
const price = `NULLIF(details->>'price', '')::numeric`;
const fipe = `NULLIF(details->>'fipe', '')::numeric`;
const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const lastSixMonths = `generate_series(date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') - interval '5 months', date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo'), interval '1 month')`;

export async function loadVehicleDashboard(tenantId: string): Promise<VehicleDashboard> {
  const [v] = await query<Record<string, string | number | null>>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE NOT draft AND details->>'status' = 'Disponível')::int AS available,
            count(*) FILTER (WHERE NOT draft AND details->>'status' = 'Reservado')::int AS reserved,
            count(*) FILTER (WHERE NOT draft AND details->>'status' = 'Vendido')::int AS sold,
            count(*) FILTER (WHERE draft)::int AS drafts,
            count(*) FILTER (WHERE draft AND created_at < now() - interval '7 days')::int AS stale_drafts,
            COALESCE(sum(${price}) FILTER (WHERE ${open}), 0) AS stock_value,
            avg((${price} / ${fipe} - 1) * 100) FILTER (WHERE ${open} AND ${price} > 0 AND ${fipe} > 0) AS fipe_gap,
            count(*) FILTER (WHERE owner_id IS NOT NULL)::int AS with_owner,
            count(*) FILTER (WHERE kind = 'intermediary' AND owner_id IS NULL)::int AS intermediary_no_owner
       FROM vehicles WHERE tenant_id = $1`, [tenantId]);
  const months = await query<{ key: string; month: number; vehicles: number }>(
    `WITH m AS (SELECT ${lastSixMonths} AS month)
     SELECT to_char(m.month, 'YYYY-MM') AS key, extract(month FROM m.month)::int AS month,
            (SELECT count(*)::int FROM vehicles x WHERE x.tenant_id = $1 AND date_trunc('month', x.created_at AT TIME ZONE 'America/Sao_Paulo') = m.month) AS vehicles
       FROM m ORDER BY m.month`, [tenantId]);
  const brands = await query<{ brand: string; n: number; value: string }>(
    `SELECT COALESCE(NULLIF(details->>'brand', ''), 'Sem marca') AS brand, count(*)::int AS n, COALESCE(sum(${price}), 0) AS value
       FROM vehicles WHERE tenant_id = $1 AND ${open} GROUP BY 1 ORDER BY n DESC, brand`, [tenantId]);
  const [bands] = await query<Record<string, number>>(
    `SELECT count(*) FILTER (WHERE ${price} > 0 AND ${price} < 50000)::int AS b1,
            count(*) FILTER (WHERE ${price} >= 50000 AND ${price} < 80000)::int AS b2,
            count(*) FILTER (WHERE ${price} >= 80000 AND ${price} < 110000)::int AS b3,
            count(*) FILTER (WHERE ${price} >= 110000 AND ${price} < 150000)::int AS b4,
            count(*) FILTER (WHERE ${price} >= 150000)::int AS b5
       FROM vehicles WHERE tenant_id = $1 AND ${open}`, [tenantId]);
  const recent = await query<{ slug: string; draft: boolean; details: Record<string, unknown>; owner_name: string | null }>(
    `SELECT v.slug, v.draft, v.details, c.name AS owner_name FROM vehicles v LEFT JOIN crm_clients c ON c.id = v.owner_id
      WHERE v.tenant_id = $1 ORDER BY v.created_at DESC, v.slug LIMIT 5`, [tenantId]);

  const top = brands.slice(0, 6).map(row => ({ label: row.brand, value: row.n, hint: `Valor anunciado: ${brl(num(row.value))}` }));
  const rest = brands.slice(6);
  if (rest.length) top.push({ label: 'Outras', value: rest.reduce((sum, row) => sum + row.n, 0), hint: `Valor anunciado: ${brl(rest.reduce((sum, row) => sum + num(row.value), 0))}` });

  return {
    vehicles: num(v.total), available: num(v.available), reserved: num(v.reserved), sold: num(v.sold), drafts: num(v.drafts), staleDrafts: num(v.stale_drafts),
    stockValue: num(v.stock_value), fipeGapPct: v.fipe_gap === null ? null : num(v.fipe_gap), withOwner: num(v.with_owner), intermediaryWithoutOwner: num(v.intermediary_no_owner),
    recentVehicles: recent.map(row => {
      const d = row.details as { brand?: string; model?: string; version?: string; year?: number; manufactureYear?: number; price?: number; status?: string };
      return {
        slug: row.slug, title: `${d.brand ?? ''} ${d.model ?? ''}`.trim(),
        detail: [d.version, d.manufactureYear && d.year ? `${d.manufactureYear}/${d.year}` : '', row.owner_name].filter(Boolean).join(' · '),
        status: row.draft ? 'Rascunho' : d.status === 'Vendido' ? 'Vendido' : d.status === 'Reservado' ? 'Reservado' : 'Publicado',
        price: typeof d.price === 'number' && d.price > 0 ? d.price : null,
      };
    }),
    months: months.map(row => ({ key: row.key, label: monthNames[row.month - 1], vehicles: row.vehicles })),
    byStatus: [
      { label: 'Disponível', value: num(v.available) }, { label: 'Reservado', value: num(v.reserved) },
      { label: 'Vendido', value: num(v.sold) }, { label: 'Rascunho', value: num(v.drafts) },
    ].sort((a, b) => b.value - a.value),
    byBrand: top,
    byPrice: [{ label: 'Até R$ 50 mil', value: num(bands.b1) }, { label: 'R$ 50 a 80 mil', value: num(bands.b2) }, { label: 'R$ 80 a 110 mil', value: num(bands.b3) }, { label: 'R$ 110 a 150 mil', value: num(bands.b4) }, { label: 'Acima de R$ 150 mil', value: num(bands.b5) }],
  };
}

export async function loadClientDashboard(tenantId: string): Promise<ClientDashboard> {
  const [c] = await query<Record<string, number>>(
    `WITH base AS (
       SELECT c.id, c.created_at,
              EXISTS (SELECT 1 FROM vehicles x WHERE x.owner_id = c.id) AS has_vehicle,
              EXISTS (SELECT 1 FROM consortium_quotas q WHERE q.client_id = c.id) AS has_quota
         FROM crm_clients c WHERE c.tenant_id = $1 AND NOT c.archived)
     SELECT count(*)::int AS clients,
            count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS new30,
            count(*) FILTER (WHERE has_vehicle)::int AS with_vehicle,
            count(*) FILTER (WHERE has_quota)::int AS with_quota,
            count(*) FILTER (WHERE has_vehicle AND has_quota)::int AS with_both,
            count(*) FILTER (WHERE NOT has_vehicle AND NOT has_quota)::int AS without_interest
       FROM base`, [tenantId]);
  const months = await query<{ key: string; month: number; clients: number }>(
    `WITH m AS (SELECT ${lastSixMonths} AS month)
     SELECT to_char(m.month, 'YYYY-MM') AS key, extract(month FROM m.month)::int AS month,
            (SELECT count(*)::int FROM crm_clients x WHERE x.tenant_id = $1 AND date_trunc('month', x.created_at AT TIME ZONE 'America/Sao_Paulo') = m.month) AS clients
       FROM m ORDER BY m.month`, [tenantId]);
  const sources = await query<{ source: string; n: number }>(
    `SELECT COALESCE(NULLIF(source, ''), 'Não informada') AS source, count(*)::int AS n FROM crm_clients WHERE tenant_id = $1 AND NOT archived GROUP BY 1 ORDER BY n DESC, source`, [tenantId]);
  return {
    clients: num(c.clients), newClients30: num(c.new30), withVehicle: num(c.with_vehicle), withConsortium: num(c.with_quota), withBoth: num(c.with_both), withoutInterest: num(c.without_interest),
    months: months.map(row => ({ key: row.key, label: monthNames[row.month - 1], clients: row.clients })),
    bySource: sources.map(row => ({ label: row.source, value: row.n })),
  };
}
