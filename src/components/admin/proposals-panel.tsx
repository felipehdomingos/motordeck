'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { brl, fromCents, toCents } from '@/lib/consortium-format';
import type { AreaId } from '@/lib/areas';
import type { CrmClient } from '@/lib/crm';
import type { Proposal } from '@/lib/proposals';
import { proposalStatuses } from '@/lib/proposals-format';
import Drawer from './crm/drawer';

type Form = { id: string; clientId: string; title: string; description: string; value: string; validUntil: string; status: string; notes: string };
const empty: Form = { id: '', clientId: '', title: '', description: '', value: '', validUntil: '', status: 'draft', notes: '' };
const dateBr = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';

export default function ProposalsPanel({ area, canWrite, initialClientId }: { area: AreaId; canWrite: boolean; initialClientId: string }) {
  const [items, setItems] = useState<Proposal[] | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<Form | null>(initialClientId && canWrite ? { ...empty, clientId: initialClientId } : null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    fetch(`/api/admin/crm/proposals?${new URLSearchParams({ area, status })}`).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setItems(data);
    }).catch(error => { setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as propostas.'); });
  }, [area, status, reload]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/crm/proposals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, ...body }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, [area]);

  const patch = (key: keyof Form, value: string) => setForm(current => current && { ...current, [key]: value });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const value = toCents(form.value);
    if (Number.isNaN(value)) { setMessage('Confira o valor em reais.'); return; }
    if (!form.clientId) { setMessage('Escolha o cliente.'); return; }
    if (await post({ id: form.id || undefined, clientId: form.clientId, title: form.title, description: form.description, valueCents: value, validUntil: form.validUntil || null, status: form.status, notes: form.notes })) {
      setForm(null); setMessage(form.id ? 'Proposta atualizada.' : 'Proposta criada.'); setReload(n => n + 1);
    }
  }
  async function remove(id: string) {
    if (!confirm('Excluir esta proposta? Isso não pode ser desfeito.')) return;
    if (await post({ action: 'delete', id })) { setForm(null); setMessage('Proposta excluída.'); setReload(n => n + 1); }
  }
  const edit = (p: Proposal) => { setMessage(''); setForm({ id: p.id, clientId: p.clientId, title: p.title, description: p.description, value: fromCents(p.valueCents), validUntil: p.validUntil ?? '', status: p.status, notes: p.notes }); };

  return <section className="adm-card">
    <div className="adm-toolbar adm-toolbar-pad">
      <select className="adm-select" value={status} onChange={event => setStatus(event.target.value)} aria-label="Situação"><option value="">Todas as situações</option>{Object.entries(proposalStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      {canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty }); }}><Plus size={17}/> Nova proposta</button>}
    </div>
    {message && <p className="adm-note" role="status">{message}</p>}
    <p className="adm-muted adm-count">{items === null ? 'Carregando...' : `${items.length} ${items.length === 1 ? 'proposta' : 'propostas'}`}</p>
    {items && items.length > 0 && <div className="adm-table-wrap" tabIndex={0} aria-label="Tabela de propostas"><table className="adm-table">
      <thead><tr><th>Proposta</th><th>Cliente</th><th className="adm-num">Valor</th><th>Validade</th><th>Situação</th></tr></thead>
      <tbody>{items.map(p => <tr key={p.id}>
        <th scope="row">{canWrite ? <button type="button" className="adm-link-btn" onClick={() => edit(p)}>{p.title}</button> : p.title}</th>
        <td>{p.clientName}<small>{p.clientPhone}</small></td><td className="adm-num">{brl(p.valueCents)}</td><td>{dateBr(p.validUntil)}</td>
        <td>{proposalStatuses[p.status as keyof typeof proposalStatuses] ?? p.status}</td>
      </tr>)}</tbody></table></div>}
    {items && items.length === 0 && !message && <p className="adm-empty adm-empty-flat">{status ? 'Nenhuma proposta nesta situação.' : 'Crie a primeira proposta para registrar o que foi oferecido ao cliente.'}</p>}
    <Drawer open={form !== null} title={form?.id ? 'Editar proposta' : 'Nova proposta'} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Cliente<select value={form.clientId} onChange={e => patch('clientId', e.target.value)} required><option value="">Escolha...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <label className="adm-field adm-full">Título<input value={form.title} onChange={e => patch('title', e.target.value)} maxLength={160} required placeholder={area === 'vehicles' ? 'Ex.: Civic 2019 à vista' : 'Ex.: Carta de R$ 80 mil em 80 meses'}/></label>
        <label className="adm-field adm-full">O que está sendo oferecido<textarea rows={4} value={form.description} onChange={e => patch('description', e.target.value)} maxLength={3000}/></label>
        <label className="adm-field">Valor (R$)<input inputMode="decimal" value={form.value} onChange={e => patch('value', e.target.value)}/></label>
        <label className="adm-field">Válida até<input type="date" value={form.validUntil} onChange={e => patch('validUntil', e.target.value)}/></label>
        <label className="adm-field">Situação<select value={form.status} onChange={e => patch('status', e.target.value)}>{Object.entries(proposalStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="adm-field adm-full">Observações<textarea rows={2} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={3000}/></label>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar proposta'}</button>
          {form.id && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => remove(form.id)}><Trash2 size={16}/> Excluir</button>}
        </div>
      </form>}
    </Drawer>
  </section>;
}
