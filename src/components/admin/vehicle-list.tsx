'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CarFront, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { LocalVehicle } from '@/lib/local-vehicles';
import { money } from '@/lib/data';
import { vehiclesRequest } from './vehicle-utils';

type Filter = 'todos' | 'publicados' | 'rascunhos' | 'vendidos';
const filters: { id: Filter; label: string }[] = [{ id: 'todos', label: 'Todos' }, { id: 'publicados', label: 'Publicados' }, { id: 'rascunhos', label: 'Rascunhos' }, { id: 'vendidos', label: 'Vendidos' }];
const statusOf = (v: LocalVehicle) => v.draft ? 'Rascunho' : v.status === 'Vendido' ? 'Vendido' : v.status === 'Reservado' ? 'Reservado' : 'Publicado';

function useVehicles() {
  const [items, setItems] = useState<LocalVehicle[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    vehiclesRequest<LocalVehicle[]>().then(records => { if (active) setItems(records); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível carregar os veículos.'); });
    return () => { active = false; };
  }, []);
  return { items, setItems, error, setError };
}

export function VehicleList({ canWrite, canDelete, saved }: { canWrite: boolean; canDelete: boolean; saved?: string }) {
  const { items, setItems, error, setError } = useVehicles();
  const [filter, setFilter] = useState<Filter>('todos');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');

  const shown = useMemo(() => (items ?? []).filter(v => {
    const status = statusOf(v);
    if (filter === 'publicados' && !(status === 'Publicado' || status === 'Reservado')) return false;
    if (filter === 'rascunhos' && status !== 'Rascunho') return false;
    if (filter === 'vendidos' && status !== 'Vendido') return false;
    const text = `${v.brand} ${v.model} ${v.version} ${v.plate} ${v.ownerName ?? ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  }), [items, filter, search]);

  async function remove(slug: string) {
    if (!confirm('Excluir este veículo? Essa ação não pode ser desfeita.')) return;
    setBusy(slug); setError('');
    try { await vehiclesRequest<void>({ method: 'DELETE' }, '?slug=' + encodeURIComponent(slug)); setItems(current => (current ?? []).filter(v => v.slug !== slug)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível excluir o veículo.'); }
    setBusy('');
  }

  return <div className="adm-stack">
    {saved && <p className="adm-note" role="status">{saved === 'rascunho' ? 'Rascunho salvo.' : 'Veículo publicado no catálogo.'}</p>}
    <div className="adm-toolbar">
      <label className="adm-search"><Search size={17}/><input type="search" placeholder="Buscar por marca, modelo, placa ou proprietário" value={search} onChange={event => setSearch(event.target.value)} aria-label="Buscar veículo"/></label>
      <div className="adm-tabs" role="group" aria-label="Filtrar por situação">{filters.map(item => <button key={item.id} type="button" className={filter === item.id ? 'is-on' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>)}</div>
    </div>
    {error && <p className="adm-note adm-note-warn" role="alert">{error}</p>}
    {items === null && !error && <p className="adm-muted">Carregando veículos...</p>}
    {items !== null && items.length === 0 && <div className="adm-empty"><CarFront size={38}/><h3>Nenhum veículo cadastrado</h3><p>Cadastre o primeiro carro, passo a passo.</p>{canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Cadastrar veículo</Link>}</div>}
    {items !== null && items.length > 0 && shown.length === 0 && <p className="adm-muted">Nenhum veículo encontrado com esse filtro.</p>}
    <ul className="adm-vlist">
      {shown.map(v => <li key={v.slug} className="adm-vrow">
        {v.images[0] ? <img src={v.images[0]} alt="" /> : <span className="adm-vthumb"><CarFront size={24}/></span>}
        <div className="adm-vinfo"><strong>{v.brand} {v.model}</strong><span>{v.version} · {v.manufactureYear}/{v.year}{v.ownerName ? ` · ${v.ownerName}` : ''}</span><b>{v.price ? money(v.price) : 'Sem preço'}</b></div>
        <span className={`adm-badge adm-badge-${statusOf(v).toLowerCase()}`}>{statusOf(v)}</span>
        <div className="adm-vactions">
          {!v.draft && v.status !== 'Vendido' && <Link href={`/veiculos/novo/${v.slug}`} className="adm-icon-btn" title="Ver no site" aria-label={`Ver ${v.model} no site`}><Eye size={17}/></Link>}
          {canWrite && <Link href={`/admin/veiculos/${v.slug}`} className="adm-icon-btn" title="Editar" aria-label={`Editar ${v.model}`}><Pencil size={17}/></Link>}
          {canDelete && <button type="button" className="adm-icon-btn adm-danger" disabled={busy === v.slug} onClick={() => remove(v.slug)} title="Excluir" aria-label={`Excluir ${v.model}`}><Trash2 size={17}/></button>}
        </div>
      </li>)}
    </ul>
  </div>;
}

export function Overview({ canWrite }: { canWrite: boolean }) {
  const { items, error } = useVehicles();
  const list = items ?? [];
  const stats = [
    { label: 'Veículos', value: list.length },
    { label: 'Publicados', value: list.filter(v => !v.draft && v.status !== 'Vendido').length },
    { label: 'Rascunhos', value: list.filter(v => v.draft).length },
    { label: 'Vendidos', value: list.filter(v => !v.draft && v.status === 'Vendido').length },
  ];
  const recent = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5);
  return <div className="adm-stack">
    {error && <p className="adm-note adm-note-warn" role="alert">{error}</p>}
    <div className="adm-stats">{stats.map(stat => <div className="adm-stat" key={stat.label}><span>{stat.label}</span><strong>{items === null ? '—' : stat.value}</strong></div>)}</div>
    <section className="adm-card">
      <div className="adm-card-head"><h2>Últimos cadastros</h2><Link className="adm-link" href="/admin/veiculos">Ver todos</Link></div>
      {items !== null && recent.length === 0 && <div className="adm-empty adm-empty-flat"><p>Você ainda não cadastrou nenhum veículo.</p>{canWrite && <Link className="adm-btn" href="/admin/veiculos/novo"><Plus size={17}/> Cadastrar veículo</Link>}</div>}
      <ul className="adm-vlist">{recent.map(v => <li key={v.slug} className="adm-vrow">
        {v.images[0] ? <img src={v.images[0]} alt="" /> : <span className="adm-vthumb"><CarFront size={24}/></span>}
        <div className="adm-vinfo"><strong>{v.brand} {v.model}</strong><span>{v.version} · {v.manufactureYear}/{v.year}</span></div>
        <span className={`adm-badge adm-badge-${statusOf(v).toLowerCase()}`}>{statusOf(v)}</span>
      </li>)}</ul>
    </section>
  </div>;
}
