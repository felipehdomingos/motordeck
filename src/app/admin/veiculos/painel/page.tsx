import { headers } from 'next/headers';
import Link from 'next/link';
import { Bookmark, CarFront, CircleCheck, FilePenLine, Handshake, Plus, TrendingDown, TrendingUp, TriangleAlert, Wallet } from 'lucide-react';
import { BarList, ChartCard, MonthlyColumns } from '@/components/admin/dashboard-charts';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { loadVehicleDashboard } from '@/lib/dashboard';
import { pageGuard } from '@/lib/module-access';

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.', ',')}%`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function VehicleDashboardPage() {
  const { session, tenantId } = await pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' });
  const canWrite = hasPermission(session, 'vehicles:write');
  const data = await loadVehicleDashboard(tenantId).catch(() => null);
  const header = <PageHeader title="Painel de veículos" text="Estoque, preços e movimento do catálogo." actions={<><Link className="adm-btn adm-btn-ghost" href="/admin/veiculos">Ver lista</Link>{canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Novo veículo</Link>}</>}/>;
  if (!data) return <>{header}<p className="adm-note adm-note-warn" role="alert">Não foi possível carregar os números agora. Tente novamente em instantes.</p></>;

  const metrics = [
    { label: 'Veículos no catálogo', value: String(data.available + data.reserved), icon: CarFront },
    { label: 'Veículos reservados', value: String(data.reserved), icon: Bookmark },
    { label: 'Veículos vendidos', value: String(data.sold), icon: CircleCheck },
    { label: 'Rascunhos', value: String(data.drafts), icon: FilePenLine },
    { label: 'Valor do estoque', value: brl(data.stockValue), icon: Wallet },
    { label: 'Preço médio vs FIPE', value: data.fipeGapPct === null ? '—' : pct(data.fipeGapPct), icon: data.fipeGapPct !== null && data.fipeGapPct < 0 ? TrendingDown : TrendingUp },
    { label: 'Veículos de clientes', value: String(data.withOwner), icon: Handshake },
  ];
  const attention = [
    data.staleDrafts > 0 && `${plural(data.staleDrafts, 'rascunho parado', 'rascunhos parados')} há mais de 7 dias. Complete e publique, ou exclua.`,
    data.intermediaryWithoutOwner > 0 && `${plural(data.intermediaryWithoutOwner, 'veículo de intermediação está', 'veículos de intermediação estão')} sem proprietário vinculado.`,
  ].filter(Boolean) as string[];
  const table = (rows: { label: string; value: number }[], head: string) => ({ head: [head, 'Quantidade'], rows: rows.map(row => [row.label, String(row.value)]) });

  return <>
    {header}
    <div className="adm-metrics">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="adm-metric"><span className="adm-metric-icon"><Icon size={17}/></span><p>{label}</p><strong>{value}</strong></div>)}</div>
    {attention.length > 0 && <div className="adm-note adm-note-warn adm-gap" role="status"><TriangleAlert size={15} style={{ verticalAlign: '-2px' }}/> <strong>Atenção</strong><ul>{attention.map(text => <li key={text}>{text}</li>)}</ul></div>}
    <div className="adm-charts adm-gap">
      <ChartCard wide title="Cadastros por mês" subtitle="Veículos cadastrados nos últimos 6 meses" table={{ head: ['Mês', 'Veículos'], rows: data.months.map(month => [`${month.label}/${month.key.slice(0, 4)}`, String(month.vehicles)]) }}>
        <MonthlyColumns months={data.months} series={[{ key: 'vehicles', label: 'Veículos cadastrados', color: 'var(--adm-s1)' }]}/>
      </ChartCard>
      <ChartCard title="Veículos por situação" subtitle="Todo o cadastro" table={table(data.byStatus, 'Situação')}><BarList rows={data.byStatus} empty="Cadastre veículos para ver a distribuição."/></ChartCard>
      <ChartCard title="Estoque por marca" subtitle="Disponíveis e reservados" table={table(data.byBrand, 'Marca')}><BarList rows={data.byBrand} empty="Publique veículos para ver o estoque por marca."/></ChartCard>
      <ChartCard title="Estoque por faixa de preço" subtitle="Disponíveis e reservados, pelo preço anunciado" table={table(data.byPrice, 'Faixa')}><BarList rows={data.byPrice} empty="Publique veículos com preço para ver as faixas."/></ChartCard>
    </div>
    <section className="adm-card adm-gap">
      <div className="adm-card-head"><h2>Últimos veículos</h2><Link className="adm-link" href="/admin/veiculos">Ver todos</Link></div>
      {data.recentVehicles.length === 0 ? <p className="adm-empty adm-empty-flat">Nenhum veículo cadastrado ainda.</p> : <ul className="adm-rows">{data.recentVehicles.map(vehicle => <li key={vehicle.slug}>
        <span className="adm-rows-main"><strong>{vehicle.title}</strong><small>{vehicle.detail || '—'}</small></span>
        <span className="adm-rows-side"><span className={`adm-badge adm-badge-${vehicle.status.toLowerCase()}`}>{vehicle.status}</span>{vehicle.price !== null && <b>{brl(vehicle.price)}</b>}</span></li>)}</ul>}
    </section>
  </>;
}
