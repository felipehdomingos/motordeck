import { headers } from 'next/headers';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import PageHeader from '@/components/admin/page-header';
import { VehicleList } from '@/components/admin/vehicle-list';
import { getAdminSession, hasPermission } from '@/lib/admin-access';

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ salvo?: string }> }) {
  const [session, { salvo }] = await Promise.all([getAdminSession(await headers()), searchParams]);
  const canWrite = hasPermission(session, 'vehicles:write');
  return <><PageHeader title="Veículos" text="Todos os carros do seu catálogo." actions={canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Novo veículo</Link>}/><VehicleList canWrite={canWrite} canDelete={hasPermission(session, 'vehicles:delete')} saved={salvo}/></>;
}
