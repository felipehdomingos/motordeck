// Sem imports de servidor: serve ao navegador também.
export const financeKinds = {
  payable: { label: 'Contas a pagar', one: 'conta a pagar', party: 'Fornecedor', action: 'Pagar', done: 'Pago', slug: 'contas-a-pagar' },
  receivable: { label: 'Contas a receber', one: 'conta a receber', party: 'Pagador', action: 'Receber', done: 'Recebido', slug: 'contas-a-receber' },
} as const;
export type FinanceKind = keyof typeof financeKinds;
export const isFinanceKind = (value: unknown): value is FinanceKind => typeof value === 'string' && Object.hasOwn(financeKinds, value);
export const financeStatuses = { open: 'Em aberto', overdue: 'Vencida', paid: 'Quitada' } as const;
export const financeCategories = {
  payable: ['Comissão', 'Aluguel', 'Salários', 'Impostos', 'Marketing', 'Manutenção', 'Documentação', 'Fornecedores', 'Outros'],
  receivable: ['Venda de veículo', 'Entrada', 'Parcela', 'Taxa de adesão', 'Comissão da administradora', 'Outros'],
} as const;
