// Sem imports de servidor: serve ao navegador também.
export const commissionStatuses = { pending: 'Pendente', approved: 'Aprovada', paid: 'Paga' } as const;
// "1,5" -> 150 (pontos-base). Vazio ou inválido -> NaN.
export function toBasisPoints(text: string) {
  const n = Number(text.trim().replace('%', '').replace(',', '.'));
  return text.trim() && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) : NaN;
}
export const fromBasisPoints = (bp: number) => (bp / 100).toString().replace('.', ',');
export const commissionAmount = (baseCents: number, bp: number) => Math.round(baseCents * bp / 10000);
