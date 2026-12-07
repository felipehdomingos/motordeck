import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import QuickSearch from '@/components/store/quick-search';
import { BrandMark, SectionTitle, VehicleTile } from '@/components/store/ui';
import { listPublished } from '@/lib/vehicle-storage';
import { requireTenant } from '@/lib/tenant-page';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const tenant = await requireTenant();
  const inventory = await listPublished(tenant.id);
  const models: Record<string, string[]> = {};
  for (const v of inventory) models[v.brand] = [...new Set([...(models[v.brand] ?? []), v.model])].sort();
  const years = [...new Set(inventory.map(v => v.year))].sort((a, b) => b - a);
  const brands = Object.keys(models).sort();
  return <>
    <section className="st-banner"><div className="container st-banner-inner">
      <div className="st-banner-copy"><span className="eyebrow light"><span className="tiny-dot"/> INTERMEDIAÇÃO E ANÚNCIOS DE VEÍCULOS · SUZANO/SP</span>
        <h1>A melhor forma de conquistar seu <em>próximo carro.</em></h1>
        <p>Encontre seu próximo carro ou venda o seu com acompanhamento profissional, atendimento direto e transparência.</p>
        <div className="button-row"><Link href="/veiculos" className="button">Ver estoque <ArrowUpRight size={18}/></Link><Link href="/venda-seu-carro" className="button outline">Vender meu veículo <ArrowRight size={17}/></Link></div></div>
      <div className="st-banner-photo"><img src="/images/bruno-camaro.jpeg" alt="Bruno Mesquiatti ao lado de um Camaro amarelo"/></div>
    </div></section>

    <div className="container st-stack">
      <QuickSearch models={models} years={years}/>
      <section className="st-card st-lookup" aria-label="Busca por marca ou modelo">
        <div className="st-lookup-head"><div><h2>Qual veículo você está buscando?</h2>
          <form action="/veiculos" method="get" role="search" className="st-searchbox"><input name="q" type="search" maxLength={80} placeholder="Digite a marca ou modelo desejado" aria-label="Marca ou modelo"/><button type="submit" aria-label="Buscar"><Search size={16}/></button></form></div>
          <Link href="/veiculos" className="st-btn st-btn-outline">Ver todo nosso estoque</Link></div>
        {brands.length > 0 && <ul className="st-brands">{brands.map(b => <li key={b}><Link href={`/veiculos?marca=${encodeURIComponent(b)}`}><BrandMark brand={b}/><span>{b}</span></Link></li>)}</ul>}
      </section>
    </div>

    <section className="container st-section">
      <SectionTitle>Últimas novidades</SectionTitle>
      {inventory.length === 0 ? <p className="st-note">Em breve, novos veículos por aqui. Fale comigo para saber das últimas chegadas.</p> : <div className="st-grid">{inventory.slice(0, 8).map(v => <VehicleTile key={v.slug} vehicle={v}/>)}</div>}
      <div className="st-center"><Link href="/veiculos" className="st-btn st-btn-outline st-btn-wide">Clique e veja todo nosso estoque</Link></div>
    </section>

    <section className="st-cta"><div className="container st-cta-grid">
      <div><h2>Quer vender ou trocar seu veículo?</h2><p>Fale comigo e conte com intermediação pessoal: eu organizo a venda, apresento o carro e acompanho a negociação, sem você ficar a pé.</p><Link href="/venda-seu-carro" className="st-btn st-btn-dark">Quero vender meu veículo</Link></div>
      <div><h2>Dê o primeiro passo para a sua conquista</h2><p>Financiamento, consórcio ou outras formas de pagamento: converso com você para encontrar o caminho que cabe no seu orçamento.</p><div className="st-cta-actions"><Link href="/financiamento" className="st-btn st-btn-dark">Financiamento</Link><Link href="/consorcio" className="st-btn st-btn-outline">Consórcio</Link></div></div>
    </div></section>
  </>;
}
