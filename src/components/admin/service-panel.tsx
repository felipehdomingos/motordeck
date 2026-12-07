'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageCircle, Trash2 } from 'lucide-react';
import type { AreaId } from '@/lib/areas';
import type { CrmClient } from '@/lib/crm';
import type { Interaction } from '@/lib/interactions';
import { channels, messageTemplates } from '@/lib/interactions-format';
import { whatsappLink } from '@/lib/whatsapp';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

export default function ServicePanel({ area, canWrite }: { area: AreaId; canWrite: boolean }) {
  const [items, setItems] = useState<Interaction[] | null>(null);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [clientId, setClientId] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [note, setNote] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { fetch('/api/admin/crm/clients').then(r => r.ok ? r.json() : []).then(setClients).catch(() => setClients([])); }, []);
  useEffect(() => {
    fetch(`/api/admin/crm/interactions?${new URLSearchParams({ area, clientId: filter })}`).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setItems(body);
    }).catch(error => { setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o atendimento.'); });
  }, [area, filter, reload]);

  const post = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/crm/interactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, ...body }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Não foi possível salvar.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); return false; }
    finally { setBusy(false); }
  }, [area]);

  const client = clients.find(item => item.id === clientId);
  const template = messageTemplates[area].find(item => item.id === templateId);
  const text = template && client ? template.text.replace('{nome}', client.name.split(/\s+/)[0]) : '';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!clientId) { setMessage('Escolha o cliente.'); return; }
    if (await post({ clientId, channel, note })) { setNote(''); setMessage('Atendimento registrado.'); setReload(n => n + 1); }
  }
  async function remove(id: string) {
    if (!confirm('Excluir este registro de atendimento?')) return;
    if (await post({ action: 'delete', id })) { setMessage('Registro excluído.'); setReload(n => n + 1); }
  }

  return <>
    {canWrite && <section className="adm-card">
      <form onSubmit={submit} className="adm-grid adm-pad">
        <h2 className="adm-full">Registrar atendimento</h2>
        <label className="adm-field">Cliente<select value={clientId} onChange={e => setClientId(e.target.value)} required><option value="">Escolha...</option>{clients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="adm-field">Canal<select value={channel} onChange={e => setChannel(e.target.value)}>{Object.entries(channels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="adm-field adm-full">O que foi conversado<textarea rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={2000} required/></label>
        <div className="adm-full adm-row">
          <label className="adm-field">Mensagem pronta<select value={templateId} onChange={e => setTemplateId(e.target.value)}><option value="">Sem modelo</option>{messageTemplates[area].map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          {client && <a className="adm-btn adm-btn-ghost" href={whatsappLink(client.phone, text)} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Abrir WhatsApp</a>}
        </div>
        {text && <p className="adm-muted adm-full">{text}</p>}
        {message && <p className="adm-note adm-full" role="status">{message}</p>}
        <div className="adm-drawer-actions adm-full"><button className="adm-btn" disabled={busy}>{busy ? 'Salvando...' : 'Registrar'}</button></div>
      </form>
    </section>}
    <section className="adm-card adm-gap">
      <div className="adm-toolbar adm-toolbar-pad">
        <h2>Histórico</h2>
        <select className="adm-select" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filtrar por cliente"><option value="">Todos os clientes</option>{clients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </div>
      {!canWrite && message && <p className="adm-note" role="alert">{message}</p>}
      {items && items.length === 0 && <p className="adm-empty adm-empty-flat">Nenhum atendimento registrado ainda.</p>}
      {items && items.length > 0 && <ul className="adm-rows">{items.map(item => <li key={item.id}>
        <span className="adm-rows-main"><strong>{item.clientName} <small>{channels[item.channel as keyof typeof channels] ?? item.channel}</small></strong><small>{item.note}</small></span>
        <span className="adm-rows-side"><b>{when(item.createdAt)}</b>{item.author && <small>{item.author}</small>}
          <a className="adm-icon-btn" href={whatsappLink(item.clientPhone)} target="_blank" rel="noreferrer" aria-label={`Abrir WhatsApp de ${item.clientName}`}><MessageCircle size={16}/></a>
          {canWrite && <button type="button" className="adm-icon-btn" aria-label="Excluir registro" disabled={busy} onClick={() => remove(item.id)}><Trash2 size={16}/></button>}</span></li>)}</ul>}
    </section>
  </>;
}
