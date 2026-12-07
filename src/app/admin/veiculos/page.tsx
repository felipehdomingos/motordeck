import { headers } from 'next/headers';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import PageHeader from '@/components/admin/page-header';
import { VehicleList } from '@/components/admin/vehicle-list';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<{ salvo?: string }> }) {
  const [{ session }, { salvo }] = await Promise.all([pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' }), searchParams]);
  const canWrite = hasPermission(session, 'vehicles:write');
  return <><PageHeader title="Veículos" text="Todos os carros do seu catálogo." actions=<>{<Link className="adm-btn adm-btn-ghost" href="/admin/veiculos/painel">Painel</Link>}{canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Novo veículo</Link>}</>/><VehicleList canWrite={canWrite} canDelete={hasPermission(session, 'vehicles:delete')} saved={salvo}/></>;
}
