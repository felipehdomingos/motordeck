'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Banknote, Check, Plus, Trash2 } from 'lucide-react';
import { brl, fromCents, toCents } from '@/lib/consortium-format';
import type { AreaId } from '@/lib/areas';
import type { Commission, CommissionList } from '@/lib/commissions';
import { commissionAmount, commissionStatuses, fromBasisPoints, toBasisPoints } from '@/lib/commissions-format';
import type { CrmClient } from '@/lib/crm';
import Drawer from './crm/drawer';

type Form = { id: string; clientId: string; seller: string; description: string; base: string; percent: string; notes: string };
const empty: Form = { id: '', clientId: '', seller: '', description: '', base: '', percent: '', notes: '' };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dateBr = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';

export default function CommissionsPanel({ area, canWrite, defaultSeller }: { area: AreaId; canWrite: boolean; defaultSeller: string }) {
  const [data, setData] = useState<CommissionList | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    fetch(`/api/admin/commissions?${new URLSearchParams({ area, status })}`).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setData(body);
    }).catch(error => { setData({ items: [], totals: { pending: 0, approved: 0, paidMonth: 0 }, bySeller: [] }); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as comissões.'); });
  }, [area, status, reload]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/commissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, ...body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, [area]);

  const patch = (key: keyof Form, value: string) => setForm(current => current && { ...current, [key]: value });
  const preview = form ? (() => { const base = toCents(form.base), bp = toBasisPoints(form.percent); return base !== null && !Number.isNaN(base) && !Number.isNaN(bp) ? commissionAmount(base, bp) : null; })() : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const base = toCents(form.base), bp = toBasisPoints(form.percent);
    if (base === null || Number.isNaN(base)) { setMessage('Informe o valor base em reais.'); return; }
    if (Number.isNaN(bp)) { setMessage('Informe o percentual de 0 a 100.'); return; }
    if (await post({ id: form.id || undefined, clientId: form.clientId || null, seller: form.seller, description: form.description, baseCents: base, percentBp: bp, notes: form.notes })) {
      setForm(null); setMessage(form.id ? 'Comissão atualizada.' : 'Comissão lançada.'); setReload(n => n + 1);
    }
  }
  const act = async (body: Record<string, unknown>, done: string) => { if (await post(body)) { setMessage(done); setReload(n => n + 1); } };
  async function remove(id: string) {
    if (!confirm('Excluir esta comissão? Isso não pode ser desfeito.')) return;
    if (await post({ action: 'delete', id })) { setForm(null); setMessage('Comissão excluída.'); setReload(n => n + 1); }
  }
  const edit = (c: Commission) => { setMessage(''); setForm({ id: c.id, clientId: c.clientId ?? '', seller: c.seller, description: c.description, base: fromCents(c.baseCents), percent: fromBasisPoints(c.percentBp), notes: c.notes }); };

  const totals = data?.totals;
  return <>
    <div className="adm-metrics">
      <div className="adm-metric"><p>Pendentes de aprovação</p><strong>{totals ? brl(totals.pending) : '—'}</strong></div>
      <div className="adm-metric"><p>Aprovadas a pagar</p><strong>{totals ? brl(totals.approved) : '—'}</strong></div>
      <div className="adm-metric"><p>Pagas no mês</p><strong>{totals ? brl(totals.paidMonth) : '—'}</strong></div>
    </div>
    {data && data.bySeller.length > 0 && <section className="adm-card adm-gap"><div className="adm-card-head"><h2>Por vendedor</h2></div>
      <ul className="adm-rows">{data.bySeller.map(row => <li key={row.seller}><span className="adm-rows-main"><strong>{row.seller}</strong><small>A pagar {brl(row.open)}</small></span><span className="adm-rows-side"><b>Pago {brl(row.paid)}</b></span></li>)}</ul></section>}
    <section className="adm-card adm-gap">
      <div className="adm-toolbar adm-toolbar-pad">
        <select className="adm-select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Situação"><option value="">Todas as situações</option>{Object.entries(commissionStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        {canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty, seller: defaultSeller }); }}><Plus size={17}/> Nova comissão</button>}
      </div>
      {message && <p className="adm-note" role="status">{message}</p>}
      {data && data.items.length > 0 && <div className="adm-table-wrap" tabIndex={0} aria-label="Tabela de comissões"><table className="adm-table">
        <thead><tr><th>Comissão</th><th>Vendedor</th><th className="adm-num">Base</th><th className="adm-num">%</th><th className="adm-num">Valor</th><th>Situação</th>{canWrite && <th><span className="adm-sr">Ações</span></th>}</tr></thead>
        <tbody>{data.items.map(c => <tr key={c.id}>
          <th scope="row">{canWrite && c.status !== 'paid' ? <button type="button" className="adm-link-btn" onClick={() => edit(c)}>{c.description}</button> : c.description}{c.clientName && <small>{c.clientName}</small>}</th>
          <td>{c.seller}</td><td className="adm-num">{brl(c.baseCents)}</td><td className="adm-num">{fromBasisPoints(c.percentBp)}%</td><td className="adm-num">{brl(c.amountCents)}</td>
          <td>{commissionStatuses[c.status as keyof typeof commissionStatuses]}{c.status === 'paid' && <small>{dateBr(c.paidAt)}</small>}{c.financeEntryId && <small>Em contas a pagar</small>}</td>
          {canWrite && <td className="adm-row">
            {c.status === 'pending' && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => act({ action: 'status', id: c.id, status: 'approved' }, 'Comissão aprovada.')}><Check size={15}/> Aprovar</button>}
            {c.status !== 'paid' && !c.financeEntryId && c.amountCents > 0 && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => act({ action: 'payable', id: c.id, dueDate: today() }, 'Lançada em contas a pagar.')}><Banknote size={15}/> Contas a pagar</button>}
            {c.status !== 'paid' && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => act({ action: 'status', id: c.id, status: 'paid', paidAt: today() }, 'Comissão paga.')}>Marcar paga</button>}
            {c.status === 'paid' && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => act({ action: 'status', id: c.id, status: 'approved' }, 'Comissão reaberta.')}>Reabrir</button>}
          </td>}
        </tr>)}</tbody></table></div>}
      {data && data.items.length === 0 && !message && <p className="adm-empty adm-empty-flat">{status ? 'Nenhuma comissão nesta situação.' : 'Lance a primeira comissão para acompanhar o que é devido a cada vendedor.'}</p>}
    </section>
    <Drawer open={form !== null} title={form?.id ? 'Editar comissão' : 'Nova comissão'} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Descrição<input value={form.description} onChange={e => patch('description', e.target.value)} maxLength={160} required placeholder={area === 'vehicles' ? 'Ex.: Venda do Civic 2019' : 'Ex.: Cota contratada, carta de 80 mil'}/></label>
        <label className="adm-field">Vendedor<input value={form.seller} onChange={e => patch('seller', e.target.value)} maxLength={120} required/></label>
        <label className="adm-field">Cliente (opcional)<select value={form.clientId} onChange={e => patch('clientId', e.target.value)}><option value="">Nenhum</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <label className="adm-field">Valor base (R$)<input inputMode="decimal" value={form.base} onChange={e => patch('base', e.target.value)} required placeholder={area === 'vehicles' ? 'Lucro ou valor da venda' : 'Valor da carta'}/></label>
        <label className="adm-field">Percentual (%)<input inputMode="decimal" value={form.percent} onChange={e => patch('percent', e.target.value)} required placeholder="1,5"/></label>
        <p className="adm-muted adm-full">Comissão calculada: <strong>{preview === null ? '—' : brl(preview)}</strong></p>
        <label className="adm-field adm-full">Observações<textarea rows={2} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={1000}/></label>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar comissão'}</button>
          {form.id && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => remove(form.id)}><Trash2 size={16}/> Excluir</button>}
        </div>
      </form>}
    </Drawer>
  </>;
}
