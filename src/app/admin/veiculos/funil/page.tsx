import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import VehicleDealsBoard from '@/components/admin/vehicles-deals-board';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function VehicleFunnelPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const [{ session }, params] = await Promise.all([pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' }), searchParams]);
  const clientId = params.cliente && /^[a-f0-9]{24}$/.test(params.cliente) ? params.cliente : '';
  return <><PageHeader title="Funil de veículos" text="Negociações de compra e venda, da primeira conversa ao fechamento."/>
    <VehicleDealsBoard canWrite={hasPermission(session, 'vehicles:write')} initialClientId={clientId}/></>;
}
