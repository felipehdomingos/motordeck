'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { AreaId } from '@/lib/areas';
import type { CrmClient } from '@/lib/crm';
import type { Agenda, AgendaItem } from '@/lib/agenda';
import Drawer from './crm/drawer';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dateBr = (iso: string) => iso.split('-').reverse().join('/');
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export default function AgendaPanel({ area, canWrite, stageLabels }: { area: AreaId; canWrite: boolean; stageLabels: Record<string, string> }) {
  const [data, setData] = useState<Agenda | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<{ title: string; dueDate: string; clientId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    fetch(`/api/admin/crm/agenda?area=${area}`).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setData(body);
    }).catch(error => { setData({ items: [], stale: [], staleDays: 7 }); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar a agenda.'); });
  }, [area, reload]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/crm/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, ...body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, [area]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    if (await post({ title: form.title, dueDate: form.dueDate, clientId: form.clientId || null })) { setForm(null); setMessage('Tarefa criada.'); setReload(n => n + 1); }
  }
  async function act(action: 'complete' | 'delete', id: string) { if (await post({ action, id })) { setMessage(''); setReload(n => n + 1); } }

  const t = today(), week = addDays(t, 7);
  const groups = data ? [
    { id: 'late', title: 'Atrasados', items: data.items.filter(i => i.date < t) },
    { id: 'today', title: 'Hoje', items: data.items.filter(i => i.date === t) },
    { id: 'week', title: 'Próximos 7 dias', items: data.items.filter(i => i.date > t && i.date <= week) },
    { id: 'later', title: 'Depois', items: data.items.filter(i => i.date > week) },
  ] : [];
  const row = (item: AgendaItem) => <li key={`${item.source}-${item.id}`}>
    <span className="adm-rows-main"><strong>{item.href ? <Link className="adm-link-btn" href={item.href}>{item.title}</Link> : item.title}</strong><small>{item.client || 'Sem cliente'}</small></span>
    <span className="adm-rows-side"><b>{dateBr(item.date)}</b>
      {item.source === 'task' && canWrite && <><button type="button" className="adm-icon-btn" aria-label={`Concluir ${item.title}`} disabled={busy} onClick={() => act('complete', item.id)}><Check size={17}/></button>
        <button type="button" className="adm-icon-btn" aria-label={`Excluir ${item.title}`} disabled={busy} onClick={() => act('delete', item.id)}><Trash2 size={16}/></button></>}</span></li>;

  return <>
    <div className="adm-toolbar">{canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ title: '', dueDate: t, clientId: '' }); }}><Plus size={17}/> Nova tarefa</button>}</div>
    {message && <p className="adm-note" role="status">{message}</p>}
    {data === null && <p className="adm-muted">Carregando...</p>}
    {data && data.items.length === 0 && <p className="adm-empty">Nada agendado. Crie uma tarefa ou defina o “próximo retorno” nas negociações.</p>}
    {groups.filter(group => group.items.length > 0).map(group => <section key={group.id} className="adm-card adm-gap"><div className="adm-card-head"><h2>{group.title}</h2><span className="adm-muted">{group.items.length}</span></div><ul className="adm-rows">{group.items.map(row)}</ul></section>)}
    {data && data.stale.length > 0 && <section className="adm-card adm-gap"><div className="adm-card-head"><h2>Sem movimento há {data.staleDays} dias ou mais</h2><span className="adm-muted">{data.stale.length}</span></div>
      <ul className="adm-rows">{data.stale.map(item => <li key={item.id}><span className="adm-rows-main"><strong><Link className="adm-link-btn" href={item.href}>{item.client}</Link></strong><small>{stageLabels[item.stage] ?? item.stage}</small></span><span className="adm-rows-side"><b>{item.days} dias</b></span></li>)}</ul></section>}
    <Drawer open={form !== null} title="Nova tarefa" onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">O que fazer<input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} maxLength={160} required placeholder="Ex.: Ligar para confirmar a visita"/></label>
        <label className="adm-field">Data<input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} required/></label>
        <label className="adm-field">Cliente (opcional)<select value={form.clientId} onChange={e => setForm({ ...form, clientId: e.target.value })}><option value="">Sem cliente</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <div className="adm-drawer-actions adm-full"><button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Criar tarefa'}</button></div>
      </form>}
    </Drawer>
  </>;
}
