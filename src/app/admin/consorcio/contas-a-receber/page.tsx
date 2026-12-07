import { headers } from 'next/headers';
import FinancePanel from '@/components/admin/finance-panel';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';

export default async function Page() {
  const { session } = await pageGuard(await headers(), { module: 'consortium', permission: 'finance:read' });
  return <><PageHeader title="Contas a receber de Consórcio" text="Lançamentos, vencimentos e baixas desta área, separados dos de outras áreas."/>
    <FinancePanel area="consortium" kind="receivable" canWrite={hasPermission(session, 'finance:write')}/></>;
}
