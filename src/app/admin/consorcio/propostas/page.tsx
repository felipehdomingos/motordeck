import { headers } from 'next/headers';
import PageHeader from '@/components/admin/page-header';
import ProposalsPanel from '@/components/admin/proposals-panel';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const [{ session }, params] = await Promise.all([pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' }), searchParams]);
  const clientId = params.cliente && /^[a-f0-9]{24}$/.test(params.cliente) ? params.cliente : '';
  return <><PageHeader title="Propostas de Consórcio" text="O que foi oferecido a cada cliente e em que situação está."/>
    <ProposalsPanel area="consortium" canWrite={hasPermission(session, 'consortium:write')} initialClientId={clientId}/></>;
}
