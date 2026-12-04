import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import PageHeader from '@/components/admin/page-header';
import UsersPanel from '@/components/admin/users-panel';
import { getAdminSession, hasPermission } from '@/lib/admin-access';

export default async function UsersPage() {
  const session = await getAdminSession(await headers());
  if (!hasPermission(session, 'users:manage')) redirect('/admin');
  return <><PageHeader title="Acessos e permissões" text="Convide pessoas e defina o que cada uma pode fazer no painel."/><UsersPanel/></>;
}
