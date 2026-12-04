import { headers } from 'next/headers';
import Link from 'next/link';
import { Header, Footer } from '@/components/ui';
import { adminUrlFor } from '@/lib/admin-url';
export default async function NotFound(){return <><Header adminUrl={adminUrlFor((await headers()).get('host'))}/><main id="conteudo"><section className="container section empty-state"><span className="eyebrow">404</span><h1>Página não encontrada.</h1><p>Vamos encontrar outro caminho para seu próximo passo.</p><Link className="button" href="/">Voltar ao início</Link></section></main><Footer/></>;}
