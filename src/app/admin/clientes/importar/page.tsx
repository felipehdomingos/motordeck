import { headers } from 'next/headers';
import Link from 'next/link';
import ImportClients from '@/components/admin/import-clients';
import PageHeader from '@/components/admin/page-header';
import { pageGuard } from '@/lib/module-access';

/* eslint-disable @next/next/no-html-link-for-pages -- download de arquivo, não é navegação */
export default async function ImportPage() {
  await pageGuard(await headers(), { permission: 'crm:write' });
  return <><PageHeader title="Importar clientes" text="Traga sua lista de outro sistema ou planilha." actions={<><a className="adm-btn adm-btn-ghost" href="/api/admin/export?resource=clients" download>Exportar clientes (CSV)</a><Link className="adm-btn adm-btn-ghost" href="/admin/clientes">Voltar</Link></>}/>
    <ImportClients/></>;
}
