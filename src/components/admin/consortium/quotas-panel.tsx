'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, Search, Star, Trash2 } from 'lucide-react';
import type { Quota } from '@/lib/consortium';
import { administrators, brl, fromCents, quotaSegments, quotaStatuses, toCents } from '@/lib/consortium-format';
import type { CrmClient } from '@/lib/crm';
import { forecast, type HistoryPoint } from '@/lib/contemplation';
import Drawer from '../crm/drawer';

type Form = { id: string; clientId: string; administrator: string; segment: string; plan: string; credit: string; term: string; installment: string; bid: string; groupCode: string; objective: string; status: string; nextReturn: string; contemplationDate: string; simulationRef: string; seller: string; notes: string };
const empty: Form = { id: '', clientId: '', administrator: 'Embracon', segment: 'auto', plan: '', credit: '', term: '', installment: '', bid: '', groupCode: '', objective: '', status: 'new', nextReturn: '', contemplationDate: '', simulationRef: '', seller: '', notes: '' };
const toForm = (q: Quota): Form => ({ id: q.id, clientId: q.clientId, administrator: q.administrator, segment: q.segment, plan: q.plan, credit: fromCents(q.creditCents), term: q.termMonths ? String(q.termMonths) : '', installment: fromCents(q.installmentCents), bid: fromCents(q.bidCents), groupCode: q.groupCode, objective: q.objective, status: q.status, nextReturn: q.nextReturn ?? '', contemplationDate: q.contemplationDate ?? '', simulationRef: q.simulationRef, seller: q.seller, notes: q.notes });
const dateBr = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';

export default function QuotasPanel({ canWrite, startNew, initialClientId }: { canWrite: boolean; startNew: boolean; initialClientId: string }) {
  const [items, setItems] = useState<Quota[] | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<Form | null>(startNew && canWrite ? { ...empty, clientId: initialClientId } : null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [team, setTeam] = useState<string[]>([]);
  useEffect(() => { fetch('/api/admin/crm/team?area=consortium').then(r => r.ok ? r.json() : []).then(setTeam).catch(() => setTeam([])); }, []);

  useEffect(() => { fetch('/api/admin/consortium/quotas?history=1').then(r => r.ok ? r.json() : []).then(setHistory).catch(() => setHistory([])); }, [reload]);
  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/consortium/quotas?${new URLSearchParams({ q, status })}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        setItems(data); setMessage('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as cotas.');
      }
    }, q ? 250 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [q, status, reload]);

  const patch = (key: keyof Form, value: string) => setForm(current => current && { ...current, [key]: value });
  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/consortium/quotas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const credit = toCents(form.credit), installment = toCents(form.installment), bid = toCents(form.bid);
    if ([credit, installment, bid].some(value => Number.isNaN(value))) { setMessage('Confira os valores em reais.'); return; }
    if (!form.clientId) { setMessage('Escolha o cliente da cota.'); return; }
    const ok = await post({ id: form.id || undefined, clientId: form.clientId, administrator: form.administrator, segment: form.segment, plan: form.plan, creditCents: credit, termMonths: form.term ? Number(form.term) : null, installmentCents: installment, bidCents: bid, groupCode: form.groupCode, objective: form.objective, status: form.status, nextReturn: form.nextReturn || null, contemplationDate: form.contemplationDate || null, simulationRef: form.simulationRef, seller: form.seller, notes: form.notes });
    if (ok) { setForm(null); setMessage(form.id ? 'Cota atualizada.' : 'Cota cadastrada.'); setReload(n => n + 1); }
  }
  async function remove(id: string) {
    if (!confirm('Excluir esta cota? Isso não pode ser desfeito.')) return;
    if (await post({ action: 'delete', id })) { setForm(null); setMessage('Cota excluída.'); setReload(n => n + 1); }
  }

  return <section className="adm-card">
    <div className="adm-toolbar adm-toolbar-pad">
      <label className="adm-search"><Search size={17}/><input type="search" value={q} onChange={event => setQ(event.target.value)} placeholder="Cliente, plano ou grupo" aria-label="Buscar cota"/></label>
      <div className="adm-row">
        <select className="adm-select" value={status} onChange={event => setStatus(event.target.value)} aria-label="Etapa"><option value="">Todas as etapas</option>{Object.entries(quotaStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        {canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty }); }}><Plus size={17}/> Nova cota</button>}
      </div>
    </div>
    {message && <p className="adm-note" role="status">{message}</p>}
    <p className="adm-muted adm-count">{items === null ? 'Carregando...' : `${items.length} ${items.length === 1 ? 'cota' : 'cotas'}`}</p>
    {items && items.length > 0 && <div className="adm-table-wrap" tabIndex={0} aria-label="Tabela de cotas"><table className="adm-table">
      <thead><tr><th>Cliente</th><th>Plano</th><th className="adm-num">Carta</th><th className="adm-num">Parcela</th><th>Etapa</th><th>Contemplação</th><th>Retorno</th></tr></thead>
      <tbody>{items.map(quota => <tr key={quota.id}>
        <th scope="row">{canWrite ? <button type="button" className="adm-link-btn" onClick={() => { setMessage(''); setForm(toForm(quota)); }}>{quota.clientName}</button> : quota.clientName}<small>{quota.administrator} · {quotaSegments[quota.segment as keyof typeof quotaSegments] ?? quota.segment}</small></th>
        <td>{quota.plan || '—'}{quota.termMonths ? <small>{quota.termMonths} meses</small> : null}</td>
        <td className="adm-num">{brl(quota.creditCents)}</td><td className="adm-num">{brl(quota.installmentCents)}</td>
        <td>{quotaStatuses[quota.status as keyof typeof quotaStatuses] ?? quota.status}</td><td>{dateBr(quota.contemplationDate)}</td><td>{dateBr(quota.nextReturn)}</td>
      </tr>)}</tbody></table></div>}
    {items && items.length === 0 && !message && <p className="adm-empty adm-empty-flat">{q || status ? 'Nenhuma cota encontrada.' : 'Cadastre a primeira cota para acompanhar a simulação e a proposta.'}</p>}

    <Drawer open={form !== null} title={form?.id ? 'Editar cota' : 'Nova cota'} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Cliente<select value={form.clientId} onChange={e => patch('clientId', e.target.value)} required><option value="">Escolha...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
        <label className="adm-field">Administradora<select value={form.administrator} onChange={e => patch('administrator', e.target.value)}>{administrators.map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="adm-field">Segmento<select value={form.segment} onChange={e => patch('segment', e.target.value)}>{Object.entries(quotaSegments).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="adm-field adm-full">Plano<input value={form.plan} onChange={e => patch('plan', e.target.value)} maxLength={120} placeholder="Ex.: Plano normal 80 meses"/></label>
        <label className="adm-field">Valor da carta (R$)<input inputMode="decimal" value={form.credit} onChange={e => patch('credit', e.target.value)} placeholder="80.000,00"/></label>
        <label className="adm-field">Prazo (meses)<input inputMode="numeric" value={form.term} onChange={e => patch('term', e.target.value.replace(/\D/g, ''))} maxLength={3}/></label>
        <label className="adm-field">Parcela (R$)<input inputMode="decimal" value={form.installment} onChange={e => patch('installment', e.target.value)} placeholder="1.100,00"/></label>
        <label className="adm-field">Grupo<input value={form.groupCode} onChange={e => patch('groupCode', e.target.value)} maxLength={40}/></label>
        <label className="adm-field">Etapa<select value={form.status} onChange={e => patch('status', e.target.value)}>{Object.entries(quotaStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {(form.status === 'contemplated' || form.status === 'contracted') && <>
          <label className="adm-field">Lance dado (R$)<input inputMode="decimal" value={form.bid} onChange={e => patch('bid', e.target.value)}/></label>
          <label className="adm-field">Data da contemplação<input type="date" value={form.contemplationDate} onChange={e => patch('contemplationDate', e.target.value)}/></label>
          <p className="adm-muted adm-full">Esses dois valores alimentam a previsão das próximas cotas.</p>
        </>}
        <label className="adm-field">Responsável<select value={form.seller} onChange={e => patch('seller', e.target.value)}><option value="">Sem responsável</option>{[...new Set([...team, ...(form.seller ? [form.seller] : [])])].map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="adm-field">Próximo retorno<input type="date" value={form.nextReturn} onChange={e => patch('nextReturn', e.target.value)}/></label>
        <label className="adm-field">Referência da simulação<input value={form.simulationRef} onChange={e => patch('simulationRef', e.target.value)} maxLength={200} placeholder="Número ou link da simulação"/></label>
        <label className="adm-field adm-full">Objetivo do cliente<input value={form.objective} onChange={e => patch('objective', e.target.value)} maxLength={300} placeholder="Ex.: trocar de carro em 2 anos"/></label>
        <label className="adm-field adm-full">Observações<textarea rows={3} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={3000}/></label>
        <Forecast form={form} history={history}/>
        <p className="adm-muted adm-full">A simulação é feita no portal da administradora e registrada aqui, à mão.</p>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar cota'}</button>
          {form.id && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => remove(form.id)}><Trash2 size={16}/> Excluir</button>}
        </div>
      </form>}
    </Drawer>
  </section>;
}

const isoBr = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '—';

// Previsão ao vivo: assim que o plano (carta, parcela) é informado, mostra quando e com que lance costuma contemplar.
function Forecast({ form, history }: { form: Form; history: HistoryPoint[] }) {
  const credit = toCents(form.credit), installment = toCents(form.installment);
  const result = credit && !Number.isNaN(installment) ? forecast(credit, installment, history) : null;
  if (!result) return <div className="adm-scenarios adm-full"><h3>Previsão de contemplação</h3><p className="adm-muted">Informe o valor da carta para ver o lance e a data previstos.</p></div>;
  return <div className="adm-scenarios adm-full">
    <h3>Previsão de contemplação</h3>
    <div className="adm-forecast">{result.scenarios.map(row => <div key={row.label} className={`adm-forecast-card${row.highlight ? ' is-best' : ''}`}>
      <strong>{row.highlight && <Star size={14} aria-label="Cenário mais provável"/>} {row.label}</strong><small>{row.note}</small>
      <dl>
        <div><dt>Lance</dt><dd>{brl(row.bidCents)} <small>{row.bidPct}% da carta</small></dd></div>
        <div><dt>Contempla em</dt><dd>{row.date ? isoBr(row.date) : '—'} <small>{row.months === null ? '' : `~${row.months} ${row.months === 1 ? 'mês' : 'meses'}`}</small></dd></div>
        <div><dt>Desembolso até lá</dt><dd>{row.outlayCents === null ? '—' : brl(row.outlayCents)}</dd></div>
      </dl></div>)}</div>
    <p className="adm-muted">{result.message}{!installment ? ' Informe a parcela para ver o desembolso.' : ''}</p>
  </div>;
}
