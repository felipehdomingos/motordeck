import { headers } from 'next/headers';
import CommissionsPanel from '@/components/admin/commissions-panel';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function CommissionsPage() {
  const { session } = await pageGuard(await headers(), { module: 'vehicles', permission: 'finance:read' });
  return <><PageHeader title="Comissões de Veículos" text="O que é devido a cada vendedor. Aprove, lance em contas a pagar e marque como paga."/>
    <CommissionsPanel area="vehicles" canWrite={hasPermission(session, 'finance:write')} defaultSeller={session.name}/></>;
}
