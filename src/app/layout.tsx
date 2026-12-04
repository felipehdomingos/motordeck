import type { Metadata } from 'next';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import './globals.css';
export const metadata: Metadata = { title: {default:'Bruno Mesquiatti | Carros & Soluções em Suzano',template:'%s | Bruno Mesquiatti'},description:'Veículos particulares, intermediação de vendas e consórcio automotivo em Suzano e no Alto Tietê. Converse com Bruno Mesquiatti.',robots:{index:false,follow:false} };
// Layout mínimo: cada grupo de rotas ((site), (auth) e admin) monta o próprio cabeçalho.
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="pt-BR"><body><a className="skip-link" href="#conteudo">Pular para o conteúdo</a>{children}</body></html>; }
