import { CrmError } from './crm';
import { cleanDate, todayBr } from './clean';
import type { AreaId } from './areas';
import { query } from './postgres';

export type Report = {
  from: string; to: string;
  created: number; won: number; lost: number; conversionPct: number | null; wonCents: number;
  receivedCents: number; paidCents: number; commissionsCents: number; overdueReceivableCents: number;
};

export function reportPeriod(from?: string, to?: string) {
  const today = todayBr();
  const start = cleanDate(from || null, 'Data inicial') ?? `${today.slice(0, 8)}01`;
  const end = cleanDate(to || null, 'Data final') ?? today;
  if (start > end) throw new CrmError('A data inicial deve ser anterior à final.');
  return { from: start, to: end };
}

// Resultado do período por área. "Fechados" = vendidos (veículos) ou cotas contratadas (consórcio), pela data da última alteração.
export async function loadReport(tenantId: string, area: AreaId, from?: string, to?: string): Promise<Report> {
  const period = reportPeriod(from, to);
  const range = [tenantId, period.from, period.to];
  const [funnel] = area === 'vehicles'
    ? await query<Record<string, string>>(`SELECT count(*) FILTER (WHERE (created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS created,
        count(*) FILTER (WHERE stage = 'won' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS won,
        count(*) FILTER (WHERE stage = 'lost' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS lost,
        COALESCE(sum(value_cents) FILTER (WHERE stage = 'won' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date), 0)::text AS won_cents
        FROM vehicle_deals WHERE tenant_id = $1`, range)
    : await query<Record<string, string>>(`SELECT count(*) FILTER (WHERE (created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS created,
        count(*) FILTER (WHERE status = 'contracted' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS won,
        count(*) FILTER (WHERE status = 'lost' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date)::text AS lost,
        COALESCE(sum(credit_cents) FILTER (WHERE status = 'contracted' AND (updated_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $2::date AND $3::date), 0)::text AS won_cents
        FROM consortium_quotas WHERE tenant_id = $1`, range);
  const [money] = await query<Record<string, string>>(
    `SELECT COALESCE(sum(COALESCE(paid_cents, amount_cents)) FILTER (WHERE kind = 'receivable' AND paid_at BETWEEN $3::date AND $4::date), 0)::text AS received,
            COALESCE(sum(COALESCE(paid_cents, amount_cents)) FILTER (WHERE kind = 'payable' AND paid_at BETWEEN $3::date AND $4::date), 0)::text AS paid,
            COALESCE(sum(amount_cents) FILTER (WHERE kind = 'receivable' AND paid_at IS NULL AND due_date < $5::date), 0)::text AS overdue
       FROM finance_entries WHERE tenant_id = $1 AND area = $2`, [tenantId, area, period.from, period.to, todayBr()]);
  const [commissions] = await query<{ total: string }>(`SELECT COALESCE(sum(amount_cents), 0)::text AS total FROM commissions WHERE tenant_id = $1 AND area = $2 AND status = 'paid' AND paid_at BETWEEN $3::date AND $4::date`, [tenantId, area, period.from, period.to]);
  const won = Number(funnel.won), lost = Number(funnel.lost);
  return {
    ...period, created: Number(funnel.created), won, lost, conversionPct: won + lost > 0 ? Math.round(won / (won + lost) * 100) : null, wonCents: Number(funnel.won_cents),
    receivedCents: Number(money.received), paidCents: Number(money.paid), commissionsCents: Number(commissions.total), overdueReceivableCents: Number(money.overdue),
  };
}
