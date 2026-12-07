import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { brl } from '@/lib/consortium-format';
import { CrmError } from '@/lib/crm';
import { loadReport, reportPeriod } from '@/lib/reports';
import { pageGuard } from '@/lib/module-access';

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const [{ session, tenantId }, params] = await Promise.all([pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' }), searchParams]);
  const seeFinance = hasPermission(session, 'finance:read');
  let period: { from: string; to: string }; let problem = '';
  try { period = reportPeriod(params.de, params.ate); } catch (error) { problem = error instanceof CrmError ? error.message : 'Período inválido.'; period = reportPeriod(); }
  const data = await loadReport(tenantId, 'vehicles', period.from, period.to).catch(() => null);
  const exportLink = (resource: string, text: string) => <a key={resource} className="adm-btn adm-btn-ghost" href={`/api/admin/export?resource=${resource}&area=vehicles`}>{text}</a>;
  const rows: [string, string][] = data ? [
    ['Negociações novos', String(data.created)], ['Fechados', String(data.won)], ['Perdidos', String(data.lost)], ['Conversão (fechados / encerrados)', data.conversionPct === null ? '—' : `${data.conversionPct}%`], ['Valor fechado', brl(data.wonCents)],
    ...(seeFinance ? [['Recebido no período', brl(data.receivedCents)], ['Pago no período', brl(data.paidCents)], ['Saldo do período', brl(data.receivedCents - data.paidCents)], ['Comissões pagas', brl(data.commissionsCents)], ['Recebíveis vencidos hoje', brl(data.overdueReceivableCents)]] as [string, string][] : []),
  ] : [];
  return <><PageHeader title="Relatórios de Veículos" text="Resultado do período, com exportação dos dados em planilha."/>
    <form method="get" className="adm-card adm-pad adm-row" aria-label="Período">
      <label className="adm-field">De<input type="date" name="de" defaultValue={period.from}/></label>
      <label className="adm-field">Até<input type="date" name="ate" defaultValue={period.to}/></label>
      <button className="adm-btn">Aplicar</button>
    </form>
    {problem && <p className="adm-note adm-note-warn" role="alert">{problem}</p>}
    {!data ? <p className="adm-note adm-note-warn adm-gap" role="alert">Não foi possível carregar o relatório agora.</p>
      : <section className="adm-card adm-gap"><div className="adm-metrics adm-pad">{rows.map(([label, value]) => <div key={label} className="adm-metric"><p>{label}</p><strong>{value}</strong></div>)}</div></section>}
    <section className="adm-card adm-gap adm-pad"><h2>Exportar (CSV)</h2><div className="adm-row">{[exportLink('deals', 'Negociações'), exportLink('proposals', 'Propostas'), ...(seeFinance ? [exportLink('receivable', 'Contas a receber'), exportLink('payable', 'Contas a pagar'), exportLink('commissions', 'Comissões')] : [])]}</div></section></>;
}
