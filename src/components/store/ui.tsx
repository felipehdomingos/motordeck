import Link from 'next/link';
import { CalendarDays, CarFront, Fuel, Gauge, Settings2 } from 'lucide-react';
import { money, whatsapp, type Vehicle } from '@/lib/data';

export const vehicleHref = (v: Vehicle) => v.slug.startsWith('local-') ? `/veiculos/novo/${v.slug}` : `/veiculos/${v.slug}`;
export const kmText = (v: Vehicle) => v.mileage ? `${v.mileage.toLocaleString('pt-BR')} km` : 'Sob consulta';

// Título de página: palavra leve + palavra forte, com o sublinhado em ciano.
export function PageTitle({ light, bold, text }: { light: string; bold: string; text?: string }) {
  return <div className="st-title"><h1>{light} <strong>{bold}</strong></h1><span className="st-underline" aria-hidden="true"/>{text && <p>{text}</p>}</div>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="st-section-title"><h2>{children}</h2><span className="st-underline" aria-hidden="true"/></div>;
}

export function BrandMark({ brand }: { brand: string }) { return <span className="st-brandmark" aria-hidden="true">{brand.slice(0, 1).toUpperCase()}</span>; }

// Cartão em grade (home e visão em grade do estoque).
export function VehicleTile({ vehicle: v }: { vehicle: Vehicle }) {
  return <article className="st-tile">
    <Link href={vehicleHref(v)} className="st-tile-img" aria-label={`Ver ${v.brand} ${v.model}`}>{v.images[0] ? <img src={v.images[0]} alt={`${v.brand} ${v.model} ${v.version}`}/> : <span className="st-noimg"><CarFront size={36}/></span>}</Link>
    <div className="st-tile-body">
      <div className="st-tile-head"><BrandMark brand={v.brand}/><div><h3>{v.model}</h3><small>{v.brand}</small></div></div>
      <p className="st-version">{v.version}</p>
      <ul className="st-specs"><li><Fuel size={14}/> {v.fuel}</li><li><Settings2 size={14}/> {v.transmission}</li><li><Gauge size={14}/> {kmText(v)}</li><li><CalendarDays size={14}/> {v.year}</li></ul>
      <div className="st-price"><small>R$</small> <strong>{money(v.price).replace('R$', '').trim()}</strong></div>
      <Link href={vehicleHref(v)} className="st-btn st-btn-outline">Ver mais</Link>
    </div>
  </article>;
}

export const sellerLink = (v: Vehicle) => whatsapp(`Olá, Bruno! Tenho interesse no ${v.brand} ${v.model} ${v.version} (${v.year}).`);
