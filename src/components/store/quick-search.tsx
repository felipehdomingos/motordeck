'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';

const prices = [20000, 30000, 40000, 50000, 70000, 100000, 150000, 200000, 300000];
const brl = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;

// "Encontre seu veículo": marca, modelo, faixa de preço e de ano. Envia para o estoque já filtrado.
export default function QuickSearch({ models, years }: { models: Record<string, string[]>; years: number[] }) {
  const [brand, setBrand] = useState('');
  const list = brand ? models[brand] ?? [] : [...new Set(Object.values(models).flat())].sort();
  return <section className="st-card st-search" aria-label="Encontre seu veículo">
    <h2>Encontre seu veículo</h2>
    <form action="/veiculos" method="get" className="st-search-grid">
      <select name="marca" aria-label="Marca" value={brand} onChange={e => setBrand(e.target.value)}><option value="">Selecione a marca</option>{Object.keys(models).sort().map(b => <option key={b}>{b}</option>)}</select>
      <select name="modelo" aria-label="Modelo" defaultValue=""><option value="">Selecione o modelo</option>{list.map(m => <option key={m}>{m}</option>)}</select>
      <select name="pmin" aria-label="Preço de" defaultValue=""><option value="">Preço de</option>{prices.map(p => <option key={p} value={p}>{brl(p)}</option>)}</select>
      <select name="pmax" aria-label="Preço até" defaultValue=""><option value="">Preço até</option>{prices.map(p => <option key={p} value={p}>{brl(p)}</option>)}</select>
      <select name="amin" aria-label="Ano de" defaultValue=""><option value="">Ano de</option>{years.map(y => <option key={y}>{y}</option>)}</select>
      <select name="amax" aria-label="Ano até" defaultValue=""><option value="">Ano até</option>{years.map(y => <option key={y}>{y}</option>)}</select>
      <button className="st-btn st-btn-dark" type="submit"><Search size={15}/> Localizar</button>
    </form>
  </section>;
}
