import { headers } from 'next/headers';
import AgendaPanel from '@/components/admin/agenda-panel';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';
import { dealStages } from '@/lib/deals-format';

export default async function AgendaPage() {
  const { session } = await pageGuard(await headers(), { module: 'vehicles', permission: 'vehicles:read' });
  return <><PageHeader title="Agenda de Veículos" text="Retornos, tarefas e propostas por vencer. O que está atrasado aparece primeiro."/>
    <AgendaPanel area="vehicles" canWrite={hasPermission(session, 'vehicles:write')} stageLabels={dealStages}/></>;
}
