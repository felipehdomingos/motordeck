'use client';

import { useState } from 'react';
import Link from 'next/link';

export type KanbanColumn = { id: string; label: string };
export type KanbanCard = { id: string; columnId: string; title: string; sub?: string; meta?: string; flag?: string; href?: string };

// Quadro de etapas. Arrastar o cartão ou escolher a etapa no seletor (teclado e celular) chamam o mesmo onMove.
export default function KanbanBoard({ columns, cards, canWrite, onMove, onOpen, empty }: {
  columns: KanbanColumn[]; cards: KanbanCard[]; canWrite: boolean; onMove: (id: string, columnId: string) => void; onOpen?: (id: string) => void; empty: string;
}) {
  const [over, setOver] = useState('');
  return <div className="adm-board" role="list">
    {columns.map(column => {
      const items = cards.filter(card => card.columnId === column.id);
      return <section key={column.id} role="listitem" aria-label={`${column.label}, ${items.length}`} className={`adm-board-col${over === column.id ? ' is-over' : ''}`}
        onDragOver={event => { if (canWrite) { event.preventDefault(); setOver(column.id); } }}
        onDragLeave={() => setOver(current => current === column.id ? '' : current)}
        onDrop={event => { event.preventDefault(); setOver(''); const id = event.dataTransfer.getData('text/plain'); const card = cards.find(item => item.id === id); if (canWrite && card && card.columnId !== column.id) onMove(id, column.id); }}>
        <h3>{column.label} <span>{items.length}</span></h3>
        {items.length === 0 && <p className="adm-muted adm-board-empty">{empty}</p>}
        <ul>{items.map(card => <li key={card.id} className="adm-board-card" draggable={canWrite} onDragStart={event => event.dataTransfer.setData('text/plain', card.id)}>
          {card.href ? <Link href={card.href} className="adm-link-btn">{card.title}</Link>
            : onOpen && canWrite ? <button type="button" className="adm-link-btn" onClick={() => onOpen(card.id)}>{card.title}</button> : <strong>{card.title}</strong>}
          {card.sub && <small>{card.sub}</small>}
          {card.meta && <small>{card.meta}</small>}
          {card.flag && <span className="adm-badge adm-badge-rascunho">{card.flag}</span>}
          {canWrite && <select className="adm-select" aria-label={`Mover ${card.title}`} value={card.columnId} onChange={event => onMove(card.id, event.target.value)}>{columns.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select>}
        </li>)}</ul>
      </section>;
    })}
  </div>;
}
