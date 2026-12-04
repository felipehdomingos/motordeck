import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import PageHeader from '@/components/admin/page-header';
import VehicleWizard from '@/components/admin/vehicle-wizard';
import { getAdminSession, hasPermission } from '@/lib/admin-access';

export default async function EditVehiclePage({ params }: { params: Promise<{ slug: string }> }) {
  const [session, { slug }] = await Promise.all([getAdminSession(await headers()), params]);
  if (!hasPermission(session, 'vehicles:write')) redirect('/admin/veiculos');
  return <><PageHeader title="Editar veículo" text="Altere o que precisar e salve ao final."/><VehicleWizard slug={slug} plateLookupEnabled={hasPermission(session, 'plate:lookup')}/></>;
}
