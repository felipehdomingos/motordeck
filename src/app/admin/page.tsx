import { headers } from 'next/headers';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import PageHeader from '@/components/admin/page-header';
import { Overview } from '@/components/admin/vehicle-list';
import { getAdminSession, hasPermission } from '@/lib/admin-access';

export default async function AdminHome() {
  const session = await getAdminSession(await headers());
  const canWrite = hasPermission(session, 'vehicles:write');
  const first = session?.name.split(/\s+/)[0] ?? '';
  return <><PageHeader title={`Olá, ${first}`} text="Acompanhe seu estoque e cadastre novos veículos." actions={canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Novo veículo</Link>}/><Overview canWrite={canWrite}/></>;
}
