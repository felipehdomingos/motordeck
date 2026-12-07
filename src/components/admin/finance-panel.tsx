'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { brl, fromCents, toCents } from '@/lib/consortium-format';
import type { AreaId } from '@/lib/areas';
import type { CrmClient } from '@/lib/crm';
import type { Entry, FinanceList } from '@/lib/finance';
import { financeCategories, financeKinds, financeStatuses, type FinanceKind } from '@/lib/finance-format';
import Drawer from './crm/drawer';

type Form = { id: string; description: string; party: string; clientId: string; category: string; amount: string; dueDate: string; notes: string };
const empty: Form = { id: '', description: '', party: '', clientId: '', category: '', amount: '', dueDate: '', notes: '' };
const dateBr = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export default function FinancePanel({ area, kind, canWrite }: { area: AreaId; kind: FinanceKind; canWrite: boolean }) {
  const meta = financeKinds[kind];
  const [data, setData] = useState<FinanceList | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/admin/finance?${new URLSearchParams({ area, kind, q, status })}`, { signal: controller.signal }).then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.message);
        setData(body);
      }).catch(error => { if (!controller.signal.aborted) { setData({ items: [], totals: { open: 0, overdue: 0, paidMonth: 0, dueWeek: 0 } }); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o financeiro.'); } });
    }, q ? 250 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [area, kind, q, status, reload]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/finance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, kind, ...body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, [area, kind]);

  const patch = (key: keyof Form, value: string) => setForm(current => current && { ...current, [key]: value });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const amount = toCents(form.amount);
    if (amount === null || Number.isNaN(amount) || amount <= 0) { setMessage('Informe um valor maior que zero.'); return; }
    if (await post({ id: form.id || undefined, description: form.description, party: form.party, clientId: form.clientId || null, category: form.category, amountCents: amount, dueDate: form.dueDate, notes: form.notes })) {
      setForm(null); setMessage(form.id ? 'Lançamento atualizado.' : 'Lançamento criado.'); setReload(n => n + 1);
    }
  }
  async function settle(entry: Entry, paid: boolean) { if (await post({ action: 'settle', id: entry.id, paid, paidAt: today() })) { setMessage(paid ? `${meta.done}: ${entry.description}.` : 'Lançamento reaberto.'); setReload(n => n + 1); } }
  async function remove(id: string) {
    if (!confirm('Excluir este lançamento? Isso não pode ser desfeito.')) return;
    if (await post({ action: 'delete', id })) { setForm(null); setMessage('Lançamento excluído.'); setReload(n => n + 1); }
  }
  const edit = (e: Entry) => { setMessage(''); setForm({ id: e.id, description: e.description, party: e.party, clientId: e.clientId ?? '', category: e.category, amount: fromCents(e.amountCents), dueDate: e.dueDate, notes: e.notes }); };

  const totals = data?.totals;
  const tiles = [
    { label: 'Em aberto', value: totals?.open }, { label: 'Vencido', value: totals?.overdue, warn: true },
    { label: 'Vence em 7 dias', value: totals?.dueWeek }, { label: `${meta.done} no mês`, value: totals?.paidMonth },
  ];
  return <>
    <div className="adm-metrics">{tiles.map(tile => <div key={tile.label} className="adm-metric"><p>{tile.label}</p><strong style={tile.warn && totals && totals.overdue > 0 ? { color: 'var(--adm-danger)' } : undefined}>{totals ? brl(tile.value ?? 0) : '—'}</strong></div>)}</div>
    <section className="adm-card adm-gap">
      <div className="adm-toolbar adm-toolbar-pad">
        <label className="adm-search"><Search size={17}/><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={`Descrição, ${meta.party.toLowerCase()} ou cliente`} aria-label="Buscar lançamento"/></label>
        <div className="adm-row">
          <select className="adm-select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Situação"><option value="">Todas</option>{Object.entries(financeStatuses).map(([id, label]) => <option key={id} value={id}>{id === 'paid' ? meta.done : label}</option>)}</select>
          {canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty }); }}><Plus size={17}/> Novo lançamento</button>}
        </div>
      </div>
      {message && <p className="adm-note" role="status">{message}</p>}
      {data && data.items.length > 0 && <div className="adm-table-wrap" tabIndex={0} aria-label={`Tabela de ${meta.label.toLowerCase()}`}><table className="adm-table">
        <thead><tr><th>Descrição</th><th>{meta.party}</th><th>Vencimento</th><th className="adm-num">Valor</th><th>Situação</th>{canWrite && <th><span className="adm-sr">Ações</span></th>}</tr></thead>
        <tbody>{data.items.map(entry => <tr key={entry.id}>
          <th scope="row">{canWrite ? <button type="button" className="adm-link-btn" onClick={() => edit(entry)}>{entry.description}</button> : entry.description}{entry.category && <small>{entry.category}</small>}</th>
          <td>{entry.party || entry.clientName || '—'}</td><td>{dateBr(entry.dueDate)}</td><td className="adm-num">{brl(entry.amountCents)}</td>
          <td>{entry.status === 'paid' ? `${meta.done} em ${dateBr(entry.paidAt)}` : entry.status === 'overdue' ? <span className="adm-badge adm-badge-rascunho">Vencida</span> : 'Em aberto'}</td>
          {canWrite && <td>{entry.status === 'paid'
            ? <button type="button" className="adm-icon-btn" aria-label={`Reabrir ${entry.description}`} disabled={busy} onClick={() => settle(entry, false)}><RotateCcw size={16}/></button>
            : <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => settle(entry, true)}><Check size={15}/> {meta.action}</button>}</td>}
        </tr>)}</tbody></table></div>}
      {data && data.items.length === 0 && !message && <p className="adm-empty adm-empty-flat">{q || status ? 'Nenhum lançamento encontrado.' : `Nenhuma ${meta.one} lançada ainda.`}</p>}
    </section>
    <Drawer open={form !== null} title={form?.id ? `Editar ${meta.one}` : `Nova ${meta.one}`} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Descrição<input value={form.description} onChange={e => patch('description', e.target.value)} maxLength={160} required/></label>
        <label className="adm-field">{meta.party}<input value={form.party} onChange={e => patch('party', e.target.value)} maxLength={120}/></label>
        <label className="adm-field">Cliente (opcional)<select value={form.clientId} onChange={e => patch('clientId', e.target.value)}><option value="">Nenhum</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <label className="adm-field">Categoria<select value={form.category} onChange={e => patch('category', e.target.value)}><option value="">Sem categoria</option>{financeCategories[kind].map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="adm-field">Valor (R$)<input inputMode="decimal" value={form.amount} onChange={e => patch('amount', e.target.value)} required/></label>
        <label className="adm-field">Vencimento<input type="date" value={form.dueDate} onChange={e => patch('dueDate', e.target.value)} required/></label>
        <label className="adm-field adm-full">Observações<textarea rows={2} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={1000}/></label>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar'}</button>
          {form.id && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => remove(form.id)}><Trash2 size={16}/> Excluir</button>}
        </div>
      </form>}
    </Drawer>
  </>;
}
