import { headers } from 'next/headers';
import Link from 'next/link';
import { ArrowRight, CarFront, ContactRound, Landmark, type LucideIcon } from 'lucide-react';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { pageGuard } from '@/lib/module-access';
import { modules as catalog, type ModuleId } from '@/lib/modules';

type Entry = { id: string; title: string; text: string; href: string; icon: LucideIcon; show: boolean };

export default async function AdminHome() {
  const { session, modules } = await pageGuard(await headers(), {});
  const has = (id: ModuleId) => modules.includes(id);
  const entries: Entry[] = [
    { id: 'vehicles', title: 'Veículos', text: catalog.vehicles.text, href: '/admin/veiculos/painel', icon: CarFront, show: has('vehicles') && hasPermission(session, 'vehicles:read') },
    { id: 'consortium', title: 'Consórcio', text: catalog.consortium.text, href: '/admin/consorcio', icon: Landmark, show: has('consortium') && hasPermission(session, 'consortium:read') },
    { id: 'clients', title: 'Clientes', text: 'Um cadastro único. Cada cliente pode ter consórcio, veículos ou os dois.', href: '/admin/clientes', icon: ContactRound, show: modules.length > 0 && hasPermission(session, 'crm:read') },
  ];
  const visible = entries.filter(entry => entry.show);
  return <>
    <PageHeader title={`Olá, ${session.name.split(/\s+/)[0]}`} text="Escolha por onde começar. Cada área tem o próprio painel."/>
    {visible.length === 0
      ? <p className="adm-note" role="status">Seu usuário ainda não tem acesso a nenhuma área. Fale com o administrador.</p>
      : <div className="adm-modules">{visible.map(({ id, title, text, href, icon: Icon }) => <Link key={id} href={href} className="adm-module">
        <span className="adm-metric-icon"><Icon size={19}/></span><strong>{title}</strong><p>{text}</p><span className="adm-module-go">Abrir painel <ArrowRight size={15}/></span></Link>)}</div>}
  </>;
}
