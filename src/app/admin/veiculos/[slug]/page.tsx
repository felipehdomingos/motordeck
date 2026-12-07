import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import VehicleWizard from '@/components/admin/vehicle-wizard';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function EditVehiclePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ session }, { slug }] = await Promise.all([pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:write' }), params]);
  return <><PageHeader title="Editar veículo" text="Altere o que precisar e salve ao final."/><VehicleWizard slug={slug} plateLookupEnabled={hasPermission(session, 'plate:lookup')} crmEnabled={hasPermission(session, 'crm:read')}/></>;
}
