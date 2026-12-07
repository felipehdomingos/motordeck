'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, CarFront, Fuel, Gauge, LayoutGrid, List, MessageCircle, Palette, Search, Settings2 } from 'lucide-react';
import { money, type Vehicle } from '@/lib/data';
import { BrandMark, VehicleTile, kmText, sellerLink, vehicleHref } from './ui';

export type InitialFilters = { q: string; marca: string; modelo: string; pmin: string; pmax: string; amin: string; amax: string };
const prices = [20000, 30000, 40000, 50000, 70000, 100000, 150000, 200000, 300000];
const brl = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;
const uniq = (list: string[]) => [...new Set(list.filter(Boolean))].sort();

export default function Inventory({ all, initial }: { all: Vehicle[]; initial: InitialFilters }) {
  const [f, setF] = useState(initial);
  const [type, setType] = useState('');
  const [transmission, setTransmission] = useState('');
  const [fuel, setFuel] = useState('');
  const [sort, setSort] = useState('');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const set = (key: keyof InitialFilters, value: string) => setF(current => ({ ...current, [key]: value, ...(key === 'marca' ? { modelo: '' } : {}) }));

  const brands = uniq(all.map(v => v.brand));
  const models = uniq(all.filter(v => !f.marca || v.brand === f.marca).map(v => v.model));
  const years = [...new Set(all.map(v => v.year))].sort((a, b) => b - a);
  const items = useMemo(() => {
    const term = f.q.trim().toLowerCase();
    const list = all.filter(v => (!term || `${v.brand} ${v.model} ${v.version}`.toLowerCase().includes(term))
      && (!f.marca || v.brand === f.marca) && (!f.modelo || v.model === f.modelo)
      && (!f.pmin || v.price >= Number(f.pmin)) && (!f.pmax || v.price <= Number(f.pmax))
      && (!f.amin || v.year >= Number(f.amin)) && (!f.amax || v.year <= Number(f.amax))
      && (!type || v.type === type) && (!transmission || v.transmission === transmission) && (!fuel || v.fuel === fuel));
    const by: Record<string, (a: Vehicle, b: Vehicle) => number> = { menor: (a, b) => a.price - b.price, maior: (a, b) => b.price - a.price, novos: (a, b) => b.year - a.year, km: (a, b) => a.mileage - b.mileage };
    return by[sort] ? [...list].sort(by[sort]) : list;
  }, [all, f, type, transmission, fuel, sort]);
  const clear = () => { setF({ q: '', marca: '', modelo: '', pmin: '', pmax: '', amin: '', amax: '' }); setType(''); setTransmission(''); setFuel(''); };

  return <>
    {brands.length > 0 && <div className="st-brandbar" role="group" aria-label="Filtrar por marca">{brands.map(b => <button key={b} type="button" className={f.marca === b ? 'is-on' : ''} onClick={() => set('marca', f.marca === b ? '' : b)} aria-pressed={f.marca === b}><BrandMark brand={b}/> {b}</button>)}</div>}
    <div className="st-inventory">
      <aside className="st-side" aria-label="Filtros">
        <div className="st-card st-side-block"><h2>Busca rápida</h2>
          <label className="st-searchbox"><input type="search" value={f.q} onChange={e => set('q', e.target.value)} placeholder="Pesquisar..." aria-label="Pesquisar veículo"/><span><Search size={15}/></span></label></div>
        <div className="st-card st-side-block"><h2>Filtros</h2>
          <label>Marca<select value={f.marca} onChange={e => set('marca', e.target.value)}><option value="">Selecione</option>{brands.map(b => <option key={b}>{b}</option>)}</select></label>
          <label>Modelo<select value={f.modelo} onChange={e => set('modelo', e.target.value)}><option value="">Selecione</option>{models.map(m => <option key={m}>{m}</option>)}</select></label>
          <div className="st-pair"><label>Ano de<select value={f.amin} onChange={e => set('amin', e.target.value)}><option value="">Selecione</option>{years.map(y => <option key={y}>{y}</option>)}</select></label><label>Ano até<select value={f.amax} onChange={e => set('amax', e.target.value)}><option value="">Selecione</option>{years.map(y => <option key={y}>{y}</option>)}</select></label></div>
          <div className="st-pair"><label>Preço de<select value={f.pmin} onChange={e => set('pmin', e.target.value)}><option value="">Selecione</option>{prices.map(p => <option key={p} value={p}>{brl(p)}</option>)}</select></label><label>Preço até<select value={f.pmax} onChange={e => set('pmax', e.target.value)}><option value="">Selecione</option>{prices.map(p => <option key={p} value={p}>{brl(p)}</option>)}</select></label></div>
          <label>Carroceria<select value={type} onChange={e => setType(e.target.value)}><option value="">Selecione</option>{uniq(all.map(v => v.type)).map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Câmbio<select value={transmission} onChange={e => setTransmission(e.target.value)}><option value="">Selecione</option>{uniq(all.map(v => v.transmission)).map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Combustível<select value={fuel} onChange={e => setFuel(e.target.value)}><option value="">Selecione</option>{uniq(all.map(v => v.fuel)).map(t => <option key={t}>{t}</option>)}</select></label>
          <button type="button" className="st-btn st-btn-outline" onClick={clear}>Limpar filtros</button>
        </div>
      </aside>
      <div className="st-results">
        <div className="st-results-bar">
          <p aria-live="polite">{items.length} {items.length === 1 ? 'veículo encontrado' : 'veículos encontrados'}.</p>
          <div className="st-results-tools">
            <div className="st-toggle" role="group" aria-label="Modo de exibição"><button type="button" className={view === 'list' ? 'is-on' : ''} aria-pressed={view === 'list'} aria-label="Lista" onClick={() => setView('list')}><List size={16}/></button><button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} aria-label="Grade" onClick={() => setView('grid')}><LayoutGrid size={16}/></button></div>
            <label className="st-sort"><span className="st-sr">Ordenar por</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="">Ordenar por</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option><option value="novos">Mais novos</option><option value="km">Menor quilometragem</option></select></label>
          </div>
        </div>
        {view === 'grid'
          ? <div className="st-grid">{items.map(v => <VehicleTile key={v.slug} vehicle={v}/>)}</div>
          : items.map(v => <article key={v.slug} className="st-card st-row">
            <Link href={vehicleHref(v)} className="st-row-img" aria-label={`Ver ${v.brand} ${v.model}`}>{v.images[0] ? <img src={v.images[0]} alt={`${v.brand} ${v.model} ${v.version}`}/> : <span className="st-noimg"><CarFront size={40}/></span>}</Link>
            <div className="st-row-body">
              <div className="st-tile-head"><BrandMark brand={v.brand}/><div><h3>{v.model}</h3><small>{v.brand}</small></div></div>
              <p className="st-version">{v.version}</p>
              <div className="st-price"><small>R$</small> <strong>{money(v.price).replace('R$', '').trim()}</strong></div>
              <dl className="st-facts"><div><Fuel size={15}/><dt>Combustível</dt><dd>{v.fuel}</dd></div><div><Settings2 size={15}/><dt>Câmbio</dt><dd>{v.transmission}</dd></div><div><Gauge size={15}/><dt>KM</dt><dd>{kmText(v)}</dd></div><div><CalendarDays size={15}/><dt>Ano</dt><dd>{v.year}</dd></div><div><Palette size={15}/><dt>Cor</dt><dd>{v.color || '—'}</dd></div></dl>
              <div className="st-row-actions"><Link href={vehicleHref(v)} className="st-btn st-btn-outline">Ver mais</Link><a className="st-btn st-btn-green" href={sellerLink(v)} target="_blank" rel="noreferrer"><MessageCircle size={15}/> Fale comigo</a></div>
            </div>
          </article>)}
        {items.length === 0 && <div className="st-card st-empty"><h2>Nenhum veículo com esses filtros.</h2><p>Altere os critérios ou <button type="button" className="st-link" onClick={clear}>limpe os filtros</button> para ver todo o estoque.</p></div>}
      </div>
    </div>
  </>;
}
