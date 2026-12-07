import { headers } from 'next/headers';
import Link from 'next/link';
import { CalendarClock, CircleCheck, Plus, TriangleAlert, Wallet, Banknote, Layers } from 'lucide-react';
import { BarList, ChartCard, MonthlyColumns } from '@/components/admin/dashboard-charts';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { compactBrl } from '@/lib/consortium-format';
import { quotaDashboard } from '@/lib/consortium';
import { pageGuard } from '@/lib/module-access';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function ConsortiumDashboardPage() {
  const { session, tenantId } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  const canWrite = hasPermission(session, 'consortium:write');
  const data = await quotaDashboard(tenantId).catch(() => null);
  const header = <PageHeader title="Painel de consórcio" text="Funil de cotas, valores de carta e retornos agendados." actions={<><Link className="adm-btn adm-btn-ghost" href="/admin/consorcio/cotas">Ver cotas</Link>{canWrite && <Link className="adm-btn" href="/admin/consorcio/cotas?novo=1"><Plus size={17}/> Nova cota</Link>}</>}/>;
  if (!data) return <>{header}<p className="adm-note adm-note-warn" role="alert">Não foi possível carregar os números agora. Tente novamente em instantes.</p></>;

  const metrics = [
    { label: 'Cotas em andamento', value: String(data.open), icon: Layers },
    { label: 'Cartas em negociação', value: compactBrl(data.openCredit), icon: Wallet },
    { label: 'Cotas contratadas', value: String(data.contracted), icon: CircleCheck },
    { label: 'Cartas contratadas', value: compactBrl(data.contractedCredit), icon: Banknote },
    { label: 'Parcela média', value: data.avgInstallment === null ? '—' : compactBrl(data.avgInstallment), icon: Wallet },
    { label: 'Lance médio contemplado', value: data.avgBidPct === null ? '—' : `${data.avgBidPct.toFixed(0)}% da carta`, icon: Wallet },
    { label: 'Tempo até contemplar', value: data.avgMonths === null ? '—' : `${data.avgMonths.toFixed(0)} meses`, icon: CalendarClock },
    { label: 'Retornos hoje', value: String(data.returnsToday), icon: CalendarClock },
  ];
  const attention = [data.returnsOverdue > 0 && `${plural(data.returnsOverdue, 'retorno atrasado', 'retornos atrasados')}. Ligue para o cliente ou reagende.`].filter(Boolean) as string[];
  const money = data.bySegment.map(row => ({ ...row, hint: compactBrl(row.value) }));

  return <>
    {header}
    <div className="adm-metrics">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="adm-metric"><span className="adm-metric-icon"><Icon size={17}/></span><p>{label}</p><strong>{value}</strong></div>)}</div>
    {attention.length > 0 && <div className="adm-note adm-note-warn adm-gap" role="status"><TriangleAlert size={15} style={{ verticalAlign: '-2px' }}/> <strong>Atenção</strong><ul>{attention.map(text => <li key={text}>{text}</li>)}</ul></div>}
    <div className="adm-charts adm-gap">
      <ChartCard wide title="Cotas cadastradas por mês" subtitle="Últimos 6 meses" table={{ head: ['Mês', 'Cotas'], rows: data.months.map(month => [`${month.label}/${month.key.slice(0, 4)}`, String(month.quotas)]) }}>
        <MonthlyColumns months={data.months} series={[{ key: 'quotas', label: 'Cotas cadastradas', color: 'var(--adm-s1)' }]}/>
      </ChartCard>
      <ChartCard title="Funil de cotas" subtitle="Quantas estão em cada etapa" table={{ head: ['Etapa', 'Cotas'], rows: data.byStage.map(row => [row.label, String(row.value)]) }}><BarList rows={data.byStage} unit="cota" empty="Cadastre cotas para ver o funil."/></ChartCard>
      <ChartCard title="Valor de carta por segmento" subtitle="Cotas não perdidas" table={{ head: ['Segmento', 'Valor de carta'], rows: money.map(row => [row.label, compactBrl(row.value)]) }}><BarList rows={money} money empty="Cadastre cotas com valor de carta."/></ChartCard>
    </div>
    <section className="adm-card adm-gap">
      <div className="adm-card-head"><h2>Próximos retornos</h2><Link className="adm-link" href="/admin/consorcio/cotas">Ver cotas</Link></div>
      {data.upcoming.length === 0 ? <p className="adm-empty adm-empty-flat">Nenhum retorno agendado.</p> : <ul className="adm-rows">{data.upcoming.map(item => <li key={item.id}>
        <span className="adm-rows-main"><strong>{item.client}</strong><small>{item.plan || 'Sem plano informado'}</small></span>
        <span className="adm-rows-side"><b>{item.date}</b>{item.overdue && <span className="adm-badge adm-badge-rascunho">Atrasado</span>}</span></li>)}</ul>}
    </section>
  </>;
}
