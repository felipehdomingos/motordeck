'use client';

import { type FocusEvent, type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { Table2, ChartColumn } from 'lucide-react';
import { compactBrl } from '@/lib/consortium-format';
import type { Slice } from '@/lib/dashboard';

export type MonthPoint = { key: string; label: string } & Record<string, string | number>;

type TipRow = { color?: string; value: string; label: string };
type Tip = { x: number; y: number; title: string; rows: TipRow[] };

// Um tooltip por gráfico: segue o ponteiro (ou o foco do teclado) e nunca é o único caminho para o dado,
// que também está nos rótulos e na tabela. Textos entram como nó de texto do React, nunca como HTML.
function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const show = (event: PointerEvent | FocusEvent, content: { title: string; rows: TipRow[] }) => {
    const area = box.current?.getBoundingClientRect();
    if (!area) return;
    let x: number, y: number;
    if ('clientX' in event) { x = event.clientX - area.left; y = event.clientY - area.top; }
    else { const mark = (event.currentTarget as HTMLElement).getBoundingClientRect(); x = mark.left - area.left + mark.width / 2; y = mark.top - area.top; }
    setTip({ x: Math.min(Math.max(x, 80), Math.max(area.width - 80, 80)), y, ...content });
  };
  const hide = () => setTip(null);
  const node = tip && <div className="adm-tip" role="status" style={{ left: tip.x, top: tip.y }}>
    <span className="adm-tip-title">{tip.title}</span>
    {tip.rows.map((row, index) => <span className="adm-tip-row" key={index}>
      {row.color && <i style={{ background: row.color }} aria-hidden="true"/>}<strong>{row.value}</strong><span>{row.label}</span></span>)}
  </div>;
  return { box, show, hide, node };
}

export function ChartCard({ title, subtitle, legend, table, children, wide }: {
  title: string; subtitle?: string; legend?: { label: string; color: string }[]; table: { head: string[]; rows: string[][] }; children: ReactNode; wide?: boolean;
}) {
  const [asTable, setAsTable] = useState(false);
  return <section className={`adm-card adm-chart${wide ? ' adm-chart-wide' : ''}`}>
    <div className="adm-card-head">
      <div><h2>{title}</h2>{subtitle && <p className="adm-muted">{subtitle}</p>}</div>
      <button type="button" className="adm-icon-btn" onClick={() => setAsTable(value => !value)} aria-pressed={asTable} title={asTable ? 'Ver gráfico' : 'Ver como tabela'} aria-label={asTable ? 'Ver gráfico' : 'Ver como tabela'}>
        {asTable ? <ChartColumn size={17}/> : <Table2 size={17}/>}
      </button>
    </div>
    {legend && !asTable && <ul className="adm-legend" aria-label="Legenda">{legend.map(item => <li key={item.label}><i style={{ background: item.color }} aria-hidden="true"/>{item.label}</li>)}</ul>}
    {asTable
      ? <div className="adm-table-wrap"><table className="adm-table adm-table-compact"><thead><tr>{table.head.map((cell, index) => <th key={cell} className={index ? 'adm-num' : ''}>{cell}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex} className={cellIndex ? 'adm-num' : ''}>{cell}</td>)}</tr>)}</tbody></table></div>
      : children}
  </section>;
}

// Barras horizontais ranqueadas, uma cor, valor na ponta. Para comparar partes de um todo sem pizza.
export function BarList({ rows, unit = 'veículo', empty, money = false }: { rows: Slice[]; unit?: string; empty: string; money?: boolean }) {
  const { box, show, hide, node } = useTip();
  const max = Math.max(...rows.map(row => row.value), 0);
  if (!rows.length || max === 0) return <p className="adm-empty adm-empty-flat">{empty}</p>;
  const format = money ? (n: number) => compactBrl(n) : undefined;
  const plural = (n: number) => format ? format(n) : `${n} ${n === 1 ? unit : unit + 's'}`;
  return <div className="adm-bars" ref={box} onPointerLeave={hide}>
    {rows.map(row => <div key={row.label} className="adm-bar-row" tabIndex={0} role="img" aria-label={`${row.label}: ${plural(row.value)}`}
      onPointerMove={event => show(event, { title: row.label, rows: [{ value: plural(row.value), label: row.hint ?? '' }] })}
      onFocus={event => show(event, { title: row.label, rows: [{ value: plural(row.value), label: row.hint ?? '' }] })} onBlur={hide}>
      <span className="adm-bar-label" title={row.label}>{row.label}</span>
      <span className="adm-bar-track"><i style={{ width: `${(row.value / max) * 100}%`, minWidth: row.value > 0 ? 2 : 0 }}/><b>{format ? format(row.value) : row.value}</b></span>
    </div>)}
    {node}
  </div>;
}

const niceMax = (value: number) => [2, 4, 6, 8, 10, 20, 40, 60, 80, 100, 200, 400, 600, 800, 1000].find(step => step >= value) ?? Math.ceil(value / 100) * 100;

// Colunas agrupadas por mês: duas séries, linhas de grade finas e o tooltip lista as duas de uma vez.
export function MonthlyColumns({ months, series }: { months: MonthPoint[]; series: { key: string; label: string; color: string }[] }) {
  const { box, show, hide, node } = useTip();
  const max = niceMax(Math.max(...months.flatMap(month => series.map(item => Number(month[item.key]))), 1));
  const ticks = [0, max / 2, max];
  if (months.every(month => series.every(item => Number(month[item.key]) === 0))) return <p className="adm-empty adm-empty-flat">Os cadastros dos últimos 6 meses aparecem aqui.</p>;
  const content = (month: MonthPoint) => ({ title: `${month.label}/${month.key.slice(0, 4)}`, rows: series.map(item => ({ color: item.color, value: String(Number(month[item.key])), label: item.label })) });
  return <div className="adm-cols" ref={box} onPointerLeave={hide}>
    <div className="adm-cols-plot">
      {ticks.map(tick => <div key={tick} className="adm-grid-line" style={{ bottom: `${(tick / max) * 100}%` }}><span>{tick}</span></div>)}
      <div className="adm-cols-groups">
        {months.map(month => <div key={month.key} className="adm-cols-group" tabIndex={0} role="img"
          aria-label={`${month.label}: ${series.map(item => `${Number(month[item.key])} ${item.label.toLowerCase()}`).join(', ')}`}
          onPointerMove={event => show(event, content(month))} onFocus={event => show(event, content(month))} onBlur={hide}>
          {series.map(item => <i key={item.key} className="adm-col" style={{ height: `${(Number(month[item.key]) / max) * 100}%`, background: item.color }}/>)}
        </div>)}
      </div>
    </div>
    <div className="adm-cols-labels">{months.map(month => <span key={month.key}>{month.label}</span>)}</div>
    {node}
  </div>;
}
