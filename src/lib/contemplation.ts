// Previsão de contemplação a partir do histórico do próprio escritório. Sem imports de servidor: roda no navegador, ao vivo.
// É estimativa para orientar a conversa com o cliente, não promessa nem extrato da administradora.
export type HistoryPoint = { bidPct: number; months: number };
export type Forecast = {
  label: string; note: string; bidPct: number; bidCents: number; months: number | null; date: string | null; outlayCents: number | null; highlight: boolean;
};
export type Outlook = { basis: 'history' | 'reference'; historySize: number; scenarios: Forecast[]; message: string };

export const MIN_HISTORY = 3;
const quantile = (sorted: number[], q: number) => {
  const pos = (sorted.length - 1) * q, low = Math.floor(pos), high = Math.ceil(pos);
  return sorted[low] + (sorted[high] - sorted[low]) * (pos - low);
};
const round1 = (n: number) => Math.round(n * 10) / 10;
export function addMonths(from: Date, months: number) {
  const date = new Date(from.getTime());
  date.setMonth(date.getMonth() + Math.round(months));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// `credit` e `installment` em centavos; installment é opcional (sem ele não há desembolso).
export function forecast(creditCents: number, installmentCents: number | null, history: HistoryPoint[], now = new Date()): Outlook | null {
  if (!(creditCents > 0)) return null;
  const cash = (bidPct: number, months: number | null) => installmentCents && months !== null ? Math.round(months * installmentCents + (creditCents * bidPct) / 100) : null;
  if (history.length < MIN_HISTORY) {
    const scenarios = [20, 30, 40].map<Forecast>(level => ({
      label: `Lance de ${level}%`, note: 'Sem histórico', bidPct: level, bidCents: Math.round((creditCents * level) / 100), months: null, date: null, outlayCents: null, highlight: level === 30,
    }));
    return { basis: 'reference', historySize: history.length, scenarios, message: `Faltam contemplações registradas (${history.length} de ${MIN_HISTORY}) para prever a data. Os lances abaixo são só faixas de referência. Ao marcar uma cota como contemplada e informar lance e data, a previsão passa a usar os seus números.` };
  }
  const bids = history.map(point => point.bidPct).sort((a, b) => a - b);
  const targets: { label: string; note: string; q: number; highlight: boolean }[] = [
    { label: 'Lance menor', note: 'Contemplou assim em 1 de cada 4 casos', q: 0.25, highlight: false },
    { label: 'Lance típico', note: 'Metade das contemplações teve lance até aqui', q: 0.5, highlight: true },
    { label: 'Lance seguro', note: 'Passou de 3 em cada 4 casos', q: 0.75, highlight: false },
  ];
  const scenarios = targets.map<Forecast>(target => {
    const bidPct = round1(quantile(bids, target.q));
    // Prazo: mediana dos que deram lance igual ou maior que esse (lance maior contempla mais cedo).
    const months = history.filter(point => point.bidPct >= bidPct).map(point => point.months).sort((a, b) => a - b);
    const m = months.length ? Math.round(quantile(months, 0.5)) : null;
    return { label: target.label, note: target.note, bidPct, bidCents: Math.round((creditCents * bidPct) / 100), months: m, date: m === null ? null : addMonths(now, m), outlayCents: cash(bidPct, m), highlight: target.highlight };
  });
  return { basis: 'history', historySize: history.length, scenarios, message: `Previsão com base em ${history.length} contemplações registradas. É uma tendência do seu histórico, não uma garantia.` };
}
