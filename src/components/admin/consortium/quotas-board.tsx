'use client';

import { useEffect, useState } from 'react';
import type { Quota } from '@/lib/consortium';
import { brl, quotaStatuses } from '@/lib/consortium-format';
import KanbanBoard from '../kanban-board';

const columns = Object.entries(quotaStatuses).map(([id, label]) => ({ id, label }));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dateBr = (iso: string) => iso.split('-').reverse().join('/');

export default function QuotasBoard({ canWrite }: { canWrite: boolean }) {
  const [items, setItems] = useState<Quota[] | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    fetch('/api/admin/consortium/quotas').then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setItems(data); setMessage('');
    }).catch(error => { setItems([]); setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o funil.'); });
  }, []);

  async function move(id: string, status: string) {
    const before = items;
    setItems(current => current && current.map(quota => quota.id === id ? { ...quota, status } : quota));
    try {
      const response = await fetch('/api/admin/consortium/quotas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'move', id, status }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível mover a cota.');
      setMessage('');
    } catch (error) { setItems(before); setMessage(error instanceof Error ? error.message : 'Não foi possível mover a cota.'); }
  }

  const cards = (items ?? []).map(quota => ({
    id: quota.id, columnId: quota.status, title: quota.clientName, href: '/admin/consorcio/cotas',
    sub: [quota.plan || 'Sem plano', brl(quota.creditCents)].join(' · '),
    meta: quota.nextReturn ? `Retorno ${dateBr(quota.nextReturn)}` : undefined,
    flag: quota.nextReturn && quota.nextReturn < today() && !['contracted', 'lost'].includes(quota.status) ? 'Retorno atrasado' : undefined,
  }));
  return <>
    {message && <p className="adm-note adm-note-warn" role="alert">{message}</p>}
    {items === null ? <p className="adm-muted">Carregando...</p> : <KanbanBoard columns={columns} cards={cards} canWrite={canWrite} onMove={move} empty="Nenhuma cota."/>}
  </>;
}
