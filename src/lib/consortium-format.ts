// Constantes e formatação do módulo de consórcio. Sem imports de servidor: serve ao navegador também.
export const quotaSegments = { auto: 'Automóvel', moto: 'Moto', imovel: 'Imóvel', pesados: 'Pesados', servicos: 'Serviços' } as const;
// Ordem do funil: cada etapa vem depois da anterior (Perdida fica fora do funil).
export const quotaStatuses = { new: 'Novo interessado', simulated: 'Simulação apresentada', proposal: 'Proposta apresentada', negotiating: 'Em negociação', contemplated: 'Contemplada', contracted: 'Contratada', lost: 'Perdida' } as const;
export const openQuotaStatuses = ['new', 'simulated', 'proposal', 'negotiating', 'contemplated'] as const;
export const administrators = ['Embracon', 'Outra administradora'] as const;
export type QuotaSegment = keyof typeof quotaSegments;
export type QuotaStatus = keyof typeof quotaStatuses;

export const brl = (cents: number | null | undefined) => cents == null ? '—' : (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "R$ 1,2 mi" / "R$ 350 mil": para tiles e eixos, onde o valor cheio não cabe.
export function compactBrl(cents: number) {
  const value = cents / 100;
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  if (value >= 1_000) return `R$ ${Math.round(value / 1_000)} mil`;
  return `R$ ${Math.round(value)}`;
}
// "45.900,50" -> 4590050. Vazio -> null. Inválido -> NaN.
export function toCents(text: string) {
  const clean = text.trim().replace(/[R$\s]/g, '');
  if (!clean) return null;
  const value = Number(clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean);
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : NaN;
}
export const fromCents = (cents: number | null | undefined) => cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',');
