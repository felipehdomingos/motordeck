'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, CarFront, Landmark, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import type { CrmClient } from '@/lib/crm';
import { clientSources, digits, formatPhone } from '@/lib/crm-format';
import Drawer from './drawer';

type Form = { id: string; name: string; phone: string; email: string; city: string; state: string; zip: string; street: string; addressNumber: string; complement: string; neighborhood: string; source: string; notes: string; doNotContact: boolean };
const empty: Form = { id: '', name: '', phone: '', email: '', city: '', state: '', zip: '', street: '', addressNumber: '', complement: '', neighborhood: '', source: '', notes: '', doNotContact: false };
const formatCep = (value: string) => { const d = value.replace(/\D/g, '').slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };
const toForm = (c: CrmClient): Form => ({ id: c.id, name: c.name, phone: formatPhone(c.phone), email: c.email, city: c.city, state: c.state, zip: formatCep(c.zip), street: c.street, addressNumber: c.addressNumber, complement: c.complement, neighborhood: c.neighborhood, source: c.source, notes: c.notes, doNotContact: c.doNotContact });

export default function ClientsPanel({ canWrite, canVehicle, canConsortium }: { canWrite: boolean; canVehicle: boolean; canConsortium: boolean }) {
  const [items, setItems] = useState<CrmClient[] | null>(null);
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  // Depois de cadastrar um cliente novo, pergunta o que ele quer (consórcio ou veículos).
  const [chooser, setChooser] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/crm/clients?${new URLSearchParams({ q, archived: archived ? '1' : '0' })}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        setItems(data); setMessage('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar os clientes.');
      }
    }, q ? 250 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [q, archived, reload]);

  // Com 8 números, consulta o CEP e preenche rua, bairro, cidade e UF (o que já foi digitado em número/complemento fica).
  const [cepNote, setCepNote] = useState('');
  async function changeCep(value: string) {
    const masked = formatCep(value);
    patch('zip', masked); setCepNote('');
    if (masked.replace(/\D/g, '').length !== 8) return;
    setCepNote('Buscando endereço...');
    try {
      const response = await fetch(`/api/admin/crm/cep?cep=${masked.replace(/\D/g, '')}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setForm(current => current && current.zip === masked ? { ...current, street: data.street || current.street, neighborhood: data.neighborhood || current.neighborhood, city: data.city || current.city, state: data.state || current.state } : current);
      setCepNote('Endereço preenchido. Confira e informe o número.');
    } catch (error) { setCepNote(error instanceof Error ? error.message : 'Não foi possível consultar o CEP.'); }
  }
  const patch = (key: keyof Form, value: string | boolean) => setForm(current => current && { ...current, [key]: value });
  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/crm/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.');
      return data as { id?: string };
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.');
      return null;
    } finally { setBusy(false); }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const saved = await post({ ...form, phone: digits(form.phone), zip: digits(form.zip) });
    if (!saved) return;
    const created = !form.id && saved.id && (canVehicle || canConsortium);
    if (created) setChooser({ id: saved.id!, name: form.name });
    setForm(null); setMessage(form.id ? 'Cliente atualizado.' : 'Cliente cadastrado.'); setReload(n => n + 1);
  }
  async function toggleArchive(client: CrmClient) {
    if (await post({ action: 'archive', id: client.id, archived: !client.archived })) { setForm(null); setMessage(client.archived ? 'Cliente restaurado.' : 'Cliente arquivado.'); setReload(n => n + 1); }
  }
  const editing = form?.id ? items?.find(item => item.id === form.id) : undefined;

  return <section className="adm-card">
    <div className="adm-toolbar adm-toolbar-pad">
      <label className="adm-search"><Search size={17}/><input type="search" value={q} onChange={event => setQ(event.target.value)} placeholder="Nome, telefone, e-mail ou cidade" aria-label="Buscar cliente"/></label>
      <div className="adm-row">
        <div className="adm-tabs" role="group" aria-label="Situação">
          <button type="button" className={archived ? '' : 'is-on'} onClick={() => setArchived(false)}>Ativos</button>
          <button type="button" className={archived ? 'is-on' : ''} onClick={() => setArchived(true)}>Arquivados</button>
        </div>
        {canWrite && <button type="button" className="adm-btn" onClick={() => { setMessage(''); setForm({ ...empty }); }}><Plus size={17}/> Novo cliente</button>}
      </div>
    </div>
    {message && <p className="adm-note" role="status">{message}</p>}
    <p className="adm-muted adm-count">{items === null ? 'Carregando...' : `${items.length} ${items.length === 1 ? 'cliente' : 'clientes'}`}</p>
    {items && items.length > 0 && <div className="adm-table-wrap" tabIndex={0} aria-label="Tabela de clientes"><table className="adm-table">
      <thead><tr><th>Cliente</th><th>Telefone</th><th>Origem</th><th>Cidade</th><th className="adm-num">Veículos</th></tr></thead>
      <tbody>{items.map(client => <tr key={client.id}>
        <th scope="row">{canWrite ? <button type="button" className="adm-link-btn" onClick={() => { setMessage(''); setForm(toForm(client)); }}>{client.name}</button> : client.name}
          <small>{[client.email, client.doNotContact ? 'Não deseja contato' : ''].filter(Boolean).join(' · ')}</small></th>
        <td>{formatPhone(client.phone)}</td><td>{client.source || '—'}</td><td>{[client.city, client.state].filter(Boolean).join('/') || '—'}</td><td className="adm-num">{client.vehicleCount}</td>
      </tr>)}</tbody></table></div>}
    {items && items.length === 0 && !message && <p className="adm-empty adm-empty-flat">{q ? 'Nenhum cliente encontrado.' : archived ? 'Nenhum cliente arquivado.' : 'Cadastre seu primeiro cliente para vincular os veículos dele.'}</p>}

    <Drawer open={chooser !== null} title="Cliente cadastrado" onClose={() => setChooser(null)}>
      {chooser && <div className="adm-choose">
        <p><strong>{chooser.name}</strong> foi cadastrado. Qual é o interesse dele agora?</p>
        {canConsortium && <Link className="adm-choice" href={`/admin/consorcio/cotas?cliente=${chooser.id}`}><Landmark size={22}/><span><strong>Consórcio</strong><small>Abrir a cota e registrar a simulação.</small></span></Link>}
        {canVehicle && <Link className="adm-choice" href={`/admin/veiculos/novo?cliente=${chooser.id}`}><CarFront size={22}/><span><strong>Veículos</strong><small>Cadastrar o veículo dele, com consulta de placa.</small></span></Link>}
        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setChooser(null)}>Decidir depois</button>
      </div>}
    </Drawer>

    <Drawer open={form !== null} title={form?.id ? 'Editar cliente' : 'Novo cliente'} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="adm-grid">
        {message && <p className="adm-note adm-full" role="alert">{message}</p>}
        <label className="adm-field adm-full">Nome<input value={form.name} onChange={e => patch('name', e.target.value)} maxLength={120} required autoFocus/></label>
        <label className="adm-field">Telefone com DDD<input type="tel" value={form.phone} onChange={e => patch('phone', e.target.value)} maxLength={20} required placeholder="(11) 91234-5678"/></label>
        <label className="adm-field">E-mail<input type="email" value={form.email} onChange={e => patch('email', e.target.value)} maxLength={160}/></label>
        <label className="adm-field">CEP<input inputMode="numeric" value={form.zip} onChange={e => changeCep(e.target.value)} maxLength={9} placeholder="00000-000" autoComplete="postal-code"/></label>
        <p className="adm-muted adm-cep-note" role="status">{cepNote || 'Digite o CEP e o endereço é preenchido.'}</p>
        <label className="adm-field adm-full">Rua<input value={form.street} onChange={e => patch('street', e.target.value)} maxLength={160}/></label>
        <label className="adm-field">Número<input value={form.addressNumber} onChange={e => patch('addressNumber', e.target.value)} maxLength={20}/></label>
        <label className="adm-field">Complemento<input value={form.complement} onChange={e => patch('complement', e.target.value)} maxLength={100}/></label>
        <label className="adm-field adm-full">Bairro<input value={form.neighborhood} onChange={e => patch('neighborhood', e.target.value)} maxLength={100}/></label>
        <label className="adm-field">Cidade<input value={form.city} onChange={e => patch('city', e.target.value)} maxLength={100}/></label>
        <label className="adm-field">UF<input value={form.state} onChange={e => patch('state', e.target.value.toUpperCase())} maxLength={2}/></label>
        <label className="adm-field adm-full">Origem<select value={form.source} onChange={e => patch('source', e.target.value)}><option value="">—</option>{clientSources.map(source => <option key={source}>{source}</option>)}</select></label>
        <label className="adm-field adm-full">Observações<textarea rows={4} value={form.notes} onChange={e => patch('notes', e.target.value)} maxLength={3000}/></label>
        <label className="adm-check adm-full"><input type="checkbox" checked={form.doNotContact} onChange={e => patch('doNotContact', e.target.checked)}/> Não deseja contato</label>
        <div className="adm-drawer-actions adm-full">
          <button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Salvar cliente'}</button>
          {editing && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => toggleArchive(editing)}>{editing.archived ? <><ArchiveRestore size={16}/> Restaurar</> : <><Archive size={16}/> Arquivar</>}</button>}
        </div>
      </form>}
    </Drawer>
  </section>;
}
