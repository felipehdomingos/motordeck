import { headers } from 'next/headers';
import { Header, Footer, FloatingWhatsApp } from '@/components/ui';
import { adminUrlFor } from '@/lib/admin-url';
export default async function SiteLayout({children}:{children:React.ReactNode}) { return <><Header adminUrl={adminUrlFor((await headers()).get('host'))}/><main id="conteudo">{children}</main><Footer/><FloatingWhatsApp/></>; }
