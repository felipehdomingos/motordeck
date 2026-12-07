'use client';

import { useEffect, useState } from 'react';
import type { AreaId } from '@/lib/areas';
import type { Automation } from '@/lib/automations';
import { automationKinds } from '@/lib/automations-format';

export default function AutomationsPanel({ area, canWrite }: { area: AreaId; canWrite: boolean }) {
  const [items, setItems] = useState<Automation[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    fetch(`/api/admin/crm/automations?area=${area}`).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setItems(body);
    }).catch(error => { setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as automações.'); });
  }, [area]);

  async function save(next: Automation) {
    setBusy(next.kind); setMessage('');
    const before = items;
    setItems(current => current && current.map(item => item.kind === next.kind ? next : item));
    try {
      const response = await fetch('/api/admin/crm/automations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area, ...next }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.');
      setMessage('Salvo. As tarefas aparecem na agenda.');
    } catch (error) { setItems(before); setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.'); }
    finally { setBusy(''); }
  }

  return <>
    {message && <p className="adm-note" role="status">{message}</p>}
    {items === null ? <p className="adm-muted">Carregando...</p> : <div className="adm-gap">{items.map(item => {
      const meta = automationKinds[item.kind];
      return <section key={item.kind} className="adm-card adm-pad adm-gap">
        <div className="adm-card-head"><h2>{meta.label}</h2>
          <label className="adm-row"><input type="checkbox" checked={item.enabled} disabled={!canWrite || busy === item.kind} onChange={e => save({ ...item, enabled: e.target.checked })}/> {item.enabled ? 'Ligada' : 'Desligada'}</label></div>
        <p className="adm-muted">{meta.text}</p>
        <label className="adm-field">Prazo ({meta.unit})<input type="number" min={1} max={365} value={item.days} disabled={!canWrite} onChange={e => setItems(current => current && current.map(x => x.kind === item.kind ? { ...x, days: Number(e.target.value) } : x))} onBlur={() => save(item)}/></label>
      </section>;
    })}</div>}
  </>;
}
