import { headers } from 'next/headers';
import Link from 'next/link';
import PageHeader from '@/components/admin/page-header';
import QuotasPanel from '@/components/admin/consortium/quotas-panel';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function QuotasPage({ searchParams }: { searchParams: Promise<{ novo?: string; cliente?: string }> }) {
  const [{ session }, params] = await Promise.all([pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' }), searchParams]);
  const clientId = params.cliente && /^[a-f0-9]{24}$/.test(params.cliente) ? params.cliente : '';
  return <><PageHeader title="Cotas de consórcio" text="Simulações e propostas de cada cliente." actions={<Link className="adm-btn adm-btn-ghost" href="/admin/consorcio">Painel</Link>}/>
    <QuotasPanel canWrite={hasPermission(session, 'consortium:write')} startNew={Boolean(params.novo) || Boolean(clientId)} initialClientId={clientId}/></>;
}
