import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import ServicePanel from '@/components/admin/service-panel';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function ServicePage() {
  const { session } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  return <><PageHeader title="Atendimento de Consórcio" text="Registre cada contato e abra a conversa no WhatsApp com uma mensagem pronta."/>
    <ServicePanel area="consortium" canWrite={hasPermission(session, 'consortium:write')}/></>;
}
