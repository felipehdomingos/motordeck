import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import PageHeader from '@/components/admin/page-header';
import VehicleWizard from '@/components/admin/vehicle-wizard';
import { getAdminSession, hasPermission } from '@/lib/admin-access';

export default async function NewVehiclePage() {
  const session = await getAdminSession(await headers());
  if (!hasPermission(session, 'vehicles:write')) redirect('/admin/veiculos');
  return <><PageHeader title="Novo veículo" text="Cadastre o carro em poucas etapas."/><VehicleWizard plateLookupEnabled={hasPermission(session, 'plate:lookup')}/></>;
}
