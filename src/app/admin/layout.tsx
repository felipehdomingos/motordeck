import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/admin-shell';
import { getAdminSession } from '@/lib/admin-access';
import { cleanModules } from '@/lib/modules';
import { getTenant } from '@/lib/tenant';
import './admin.css';

export const metadata: Metadata = { title: { absolute: 'Painel | MotorDeck' }, robots: { index: false, follow: false } };
const roleLabels: Record<string, string> = { owner: 'Proprietário', admin: 'Administrador', editor: 'Editor', viewer: 'Visualizador', superadmin: 'Plataforma' };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const session = await getAdminSession(requestHeaders);
  if (!session) redirect('/login?next=/admin');
  const tenant = await getTenant(requestHeaders);
  const host = (requestHeaders.get('host') || '').replace(/:\d+$/, '');
  const siteUrl = host.startsWith('admin.') ? `https://${host.slice('admin.'.length)}` : '/';
  return <AdminShell
    user={{ name: session.name, email: session.email, roleLabel: roleLabels[session.role] ?? session.role, permissions: session.permissions, owner: session.role === 'owner' }}
    tenantName={tenant?.name ?? 'Painel'}
    siteUrl={siteUrl}
    modules={cleanModules(tenant?.modules)}
  >{children}</AdminShell>;
}
