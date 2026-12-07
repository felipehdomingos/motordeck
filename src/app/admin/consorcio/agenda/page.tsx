import { headers } from 'next/headers';
import AgendaPanel from '@/components/admin/agenda-panel';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';
import { quotaStatuses } from '@/lib/consortium-format';

export default async function AgendaPage() {
  const { session } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  return <><PageHeader title="Agenda de Consórcio" text="Retornos, tarefas e propostas por vencer. O que está atrasado aparece primeiro."/>
    <AgendaPanel area="consortium" canWrite={hasPermission(session, 'consortium:write')} stageLabels={quotaStatuses}/></>;
}
