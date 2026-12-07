'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { brl, fromCents, toCents } from '@/lib/consortium-format';
import type { CrmClient } from '@/lib/crm';
import type { Deal } from '@/lib/deals';
import { dealStages } from '@/lib/deals-format';
import Drawer from './crm/drawer';
import KanbanBoard from './kanban-board';

type Form = { id: string; clientId: string; interest: string; stage: string; value: string; nextReturn: string; lostReason: string; seller: string; notes: string };
const empty: Form = { id: '', clientId: '', interest: '', stage: 'new', value: '', nextReturn: '', lostReason: '', seller: '', notes: '' };
const columns = Object.entries(dealStages).map(([id, label]) => ({ id, label }));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dateBr = (iso: string) => iso.split('-').reverse().join('/');

export default function VehicleDealsBoard({ canWrite, initialClientId }: { canWrite: boolean; initialClientId: string }) {
  const [items, setItems] = useState<Deal[] | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [form, setForm] = useState<Form | null>(initialClientId && canWrite ? { ...empty, clientId: initialClientId } : null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [reload, setReload] = useState(0);
  const [team, setTeam] = useState<string[]>([]);
  useEffect(() => { fetch('/api/admin/crm/team?area=vehicles').then(r => r.ok ? r.json() : []).then(setTeam).catch(() => setTeam([])); }, []);
  useEffect(() => {
    fetch('/api/admin/vehicles/deals').then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setItems(data);
    }).catch(error => { setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o funil.'); });
  }, [reload]);
  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/vehicles/deals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, []);

  async function move(id: string, stage: string) {
    const before = items;
    setItems(current => current && current.map(deal => deal.id === id ? { ...deal, stage } : deal));
    setMessage('');
    if (!(await post({ action: 'move', id, stage }))) setItems(before);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const value = toCents(form.value);
    if (Number.isNaN(value)) { setMessage('Confira o valor em reais.'); return; }
    if (!form.clientId) { setMessage('Escolha o cliente.'); return; }
    if (await post({ id: form.id || undefined, clientId: form.clientId, interest: form.interest, stage: form.stage, valueCents: value, nextReturn: form.nextReturn || null, lostReason: form.lostReason, seller: form.seller, notes: form.notes })) {
      setForm(null); setMessage(form.id ? 'Negociação atualizada.' : 'Negociação criada.'); setReload(n => n + 1);
    }
  }
  async function remove(id: string) {
    if (!confirm('Excluir esta negociação? Isso não pode ser desfeito.')) return;
    if (await post({ action: 'delete', id })) { setForm(null); setMessage('Negociação excluída.'); setReload(n => n + 1); }
  }
  function open(id: string) {
    const deal = items?.find(item => item.id === id);
    if (deal) { setMessage(''); setForm({ id: deal.id, clientId: deal.clientId, interest: deal.interest, stage: deal.stage, value: fromCents(deal.valueCents), nextReturn: deal.nextReturn ?? '', lostReason: deal.lostReason, seller: deal.seller, notes: deal.notes }); }
  }
  const patch = (key: keyof Form, value: string) => setForm(current => current && { ...current, [key]: value });

  const cards = (items ?? []).map(deal => ({
    id: deal.id, columnId: deal.stage, title: deal.clientName,
    sub: [deal.interest || 'Sem veículo definido', deal.valueCents === null ? '' : brl(deal.valueCents)].filter(Boolean).join(' · '),
    meta: deal.nextReturn ? `Retorno ${dateBr(deal.nextReturn)}` : undefined,
    flag: deal.nextReturn && deal.nextReturn < today() && !['won', 'lost'].includes(deal.stage) ? 'Retorno atrasado' : undefined,
  }));

  return <>
    <div className="adm-toolbar">{canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty }); }}><Plus size={17}/> Nova negociação</button>}</div>
    {message && <p className="adm-note" role="status">{message}</p>}
    {items === null ? <p className="adm-muted">Carregando...</p> : <KanbanBoard columns={columns} cards={cards} canWrite={canWrite} onMove={move} onOpen={open} empty="Nenhuma negociação."/>}
    <Drawer open={form !== null} title={form?.id ? 'Editar negociação' : 'Nova negociação'} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Cliente<select value={form.clientId} onChange={e => patch('clientId', e.target.value)} required><option value="">Escolha...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <label className="adm-field adm-full">Veículo de interesse<input value={form.interest} onChange={e => patch('interest', e.target.value)} maxLength={160} placeholder="Ex.: Civic 2019 automático"/></label>
        <label className="adm-field">Etapa<select value={form.stage} onChange={e => patch('stage', e.target.value)}>{columns.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="adm-field">Valor negociado (R$)<input inputMode="decimal" value={form.value} onChange={e => patch('value', e.target.value)} placeholder="65.000,00"/></label>
        <label className="adm-field">Responsável<select value={form.seller} onChange={e => patch('seller', e.target.value)}><option value="">Sem responsável</option>{[...new Set([...team, ...(form.seller ? [form.seller] : [])])].map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="adm-field">Próximo retorno<input type="date" value={form.nextReturn} onChange={e => patch('nextReturn', e.target.value)}/></label>
        {form.stage === 'lost' && <label className="adm-field adm-full">Motivo da perda<input value={form.lostReason} onChange={e => patch('lostReason', e.target.value)} maxLength={200}/></label>}
        <label className="adm-field adm-full">Observações<textarea rows={3} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={3000}/></label>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar negociação'}</button>
          {form.id && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => remove(form.id)}><Trash2 size={16}/> Excluir</button>}
        </div>
      </form>}
    </Drawer>
  </>;
}
