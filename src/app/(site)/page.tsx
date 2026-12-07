import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CarFront, Handshake, Route, Search, Star } from 'lucide-react';
import { SectionHeading } from '@/components/ui';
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

 <section className="section services-section"><div className="container"><SectionHeading eyebrow="CARROS & SOLUÇÕES" title="Comprar, vender ou planejar." text="Para comprar, vender ou planejar: encontre a solução para o seu momento."/><div className="services-grid">{[{icon:CarFront,n:'01',title:'Seu próximo carro',text:'Conheça anúncios de veículos particulares e converse sobre o que faz sentido para você.',href:'/veiculos',link:'Explorar veículos'},{icon:Handshake,n:'02',title:'Venda sem ficar a pé',text:'Conte com uma intermediação pessoal para organizar a venda e planejar seu próximo passo.',href:'/venda-seu-carro',link:'Quero vender meu carro'},{icon:Route,n:'03',title:'Planeje sua conquista',text:'Entenda como o consórcio automotivo pode fazer parte do seu planejamento de compra.',href:'/consorcio',link:'Conhecer o consórcio'}].map(s=><article className="service-card" key={s.n}><div className="service-top"><s.icon size={30} strokeWidth={1.3}/><span>{s.n}</span></div><h3>{s.title}</h3><p>{s.text}</p><Link className="text-link" href={s.href}>{s.link}<ArrowUpRight size={17}/></Link></article>)}</div></div></section>
 <section className="review-section"><div className="container review-inner"><span className="eyebrow">REPUTAÇÃO & CONFIANÇA</span><h2>Quem já negociou comigo recomenda.</h2><p>Experiências reais de clientes que confiaram na intermediação da Mesquiatti.</p><div className="review-score"><strong>5,0</strong><div><div className="review-stars" aria-label="5 estrelas">★★★★★</div><small>45 avaliações no Google · registro de novembro de 2026</small></div></div><div className="review-grid">{[{name:'Caio Stefani',quote:'O Bruno vendeu meu carro com transparência no processo, recomendo para quem esteja precisando de compra e venda de veículos.'},{name:'Bárbara Morgado',quote:'O Bruno nos ajudou a vender o nosso carro. Foi transparente e atencioso em todo o processo! Super recomendo!'},{name:'Joaquim Alves',quote:'Top consultoria exemplar e transparente. Parabéns'},{name:'João Vitor Sousa Ferreira',quote:'Bruno super atencioso, tirava todas as dúvidas com rapidez, trouxe muito mais segurança e tranquilidade para venda'},{name:'Alex Cintra',quote:'Excelente pessoa, muito esforçado e comprometido com que faz e trabalha, recomendo, super indico.'},{name:'Joaquim Motta',quote:'Atendimento totalmente transparente e confiável do início ao fim, recomendo!'}].map(review=><article className="review-card" key={review.name}><div className="review-stars" aria-label="5 estrelas">★★★★★</div><blockquote>“{review.quote}”</blockquote><strong>{review.name}</strong><small>Avaliação publicada no Google</small></article>)}</div><a className="button review-button" href="https://share.google/xPjbSAfeRgNeImsU0" target="_blank" rel="noopener noreferrer"><Star size={18}/> Ver todas as avaliações no Google <ArrowUpRight size={17}/></a></div></section>
    <section className="st-cta"><div className="container st-cta-grid">
      <div><h2>Quer vender ou trocar seu veículo?</h2><p>Fale comigo e conte com intermediação pessoal: eu organizo a venda, apresento o carro e acompanho a negociação, sem você ficar a pé.</p><Link href="/venda-seu-carro" className="st-btn st-btn-dark">Quero vender meu veículo</Link></div>
      <div><h2>Dê o primeiro passo para a sua conquista</h2><p>Financiamento, consórcio ou outras formas de pagamento: converso com você para encontrar o caminho que cabe no seu orçamento.</p><div className="st-cta-actions"><Link href="/financiamento" className="st-btn st-btn-dark">Financiamento</Link><Link href="/consorcio" className="st-btn st-btn-outline">Consórcio</Link></div></div>
    </div></section>
  </>;
}
