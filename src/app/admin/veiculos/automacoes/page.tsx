import { headers } from 'next/headers';
import AutomationsPanel from '@/components/admin/automations-panel';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function AutomationsPage() {
  const { session } = await pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' });
  return <><PageHeader title="Automações de Veículos" text="Regras que criam tarefas sozinhas na agenda. Ligue só as que fazem sentido para o seu dia a dia."/>
    <AutomationsPanel area="vehicles" canWrite={hasPermission(session, 'vehicles:write')}/></>;
}
