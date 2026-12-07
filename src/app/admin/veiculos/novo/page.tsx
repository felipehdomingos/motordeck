import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import VehicleWizard from '@/components/admin/vehicle-wizard';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function NewVehiclePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const [{ session }, { cliente }] = await Promise.all([pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:write' }), searchParams]);
  return <><PageHeader title="Novo veículo" text="Cadastre o carro em poucas etapas."/><VehicleWizard plateLookupEnabled={hasPermission(session, 'plate:lookup')} crmEnabled={hasPermission(session, 'crm:read')} requireClient initialOwnerId={cliente && /^[a-f0-9]{24}$/.test(cliente) ? cliente : ''}/></>;
}
