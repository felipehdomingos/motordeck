import { headers } from 'next/headers';
import Link from 'next/link';
import { Handshake, Landmark, UserPlus, Users } from 'lucide-react';
import ClientsPanel from '@/components/admin/crm/clients-panel';
import { BarList, ChartCard, MonthlyColumns } from '@/components/admin/dashboard-charts';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { loadClientDashboard } from '@/lib/dashboard';
import { pageGuard } from '@/lib/module-access';

export default async function ClientsPage() {
  const { session, tenantId, modules } = await pageGuard(await headers(), { permission: 'crm:read' });
  const data = await loadClientDashboard(tenantId).catch(() => null);
  const vehicles = modules.includes('vehicles'), consortium = modules.includes('consortium');
  const metrics = data ? [
    { label: 'Clientes ativos', value: data.clients, icon: Users },
    { label: 'Novos (30 dias)', value: data.newClients30, icon: UserPlus },
    ...(vehicles ? [{ label: 'Com veículo', value: data.withVehicle, icon: Handshake }] : []),
    ...(consortium ? [{ label: 'Com consórcio', value: data.withConsortium, icon: Landmark }] : []),
  ] : [];
  return <>
    <PageHeader title="Clientes" text="Um cadastro só. Depois de salvar, você escolhe se o interesse é consórcio ou veículos." actions={hasPermission(session, 'crm:write') && <Link className="adm-btn adm-btn-ghost" href="/admin/clientes/importar">Importar / exportar</Link>}/>
    {data && <>
      <div className="adm-metrics">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="adm-metric"><span className="adm-metric-icon"><Icon size={17}/></span><p>{label}</p><strong>{value}</strong></div>)}</div>
      <div className="adm-charts adm-gap">
        <ChartCard title="Novos clientes por mês" subtitle="Últimos 6 meses" table={{ head: ['Mês', 'Clientes'], rows: data.months.map(month => [`${month.label}/${month.key.slice(0, 4)}`, String(month.clients)]) }}>
          <MonthlyColumns months={data.months} series={[{ key: 'clients', label: 'Clientes cadastrados', color: 'var(--adm-s1)' }]}/>
        </ChartCard>
        <ChartCard title="Clientes por origem" subtitle="Clientes ativos" table={{ head: ['Origem', 'Clientes'], rows: data.bySource.map(row => [row.label, String(row.value)]) }}>
          <BarList rows={data.bySource} unit="cliente" empty="Cadastre clientes para ver de onde eles vêm."/>
        </ChartCard>
      </div>
      {data.withoutInterest > 0 && <p className="adm-note adm-gap" role="status">{data.withoutInterest} {data.withoutInterest === 1 ? 'cliente ainda não tem' : 'clientes ainda não têm'} consórcio nem veículo vinculado.</p>}
    </>}
    <div className="adm-gap"><ClientsPanel canWrite={hasPermission(session, 'crm:write')} canVehicle={vehicles && hasPermission(session, 'vehicles:write')} canConsortium={consortium && hasPermission(session, 'consortium:write')}/></div>
  </>;
}
