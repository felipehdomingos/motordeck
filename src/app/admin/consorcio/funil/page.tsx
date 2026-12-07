import { headers } from 'next/headers';
import Link from 'next/link';
import PageHeader from '@/components/admin/page-header';
import QuotasBoard from '@/components/admin/consortium/quotas-board';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function ConsortiumFunnelPage() {
  const { session } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  return <><PageHeader title="Funil de consórcio" text="Cada cota na sua etapa. Arraste o cartão ou escolha a etapa para mover." actions={<Link className="adm-btn adm-btn-ghost" href="/admin/consorcio/cotas">Ver cotas</Link>}/>
    <QuotasBoard canWrite={hasPermission(session, 'consortium:write')}/></>;
}
