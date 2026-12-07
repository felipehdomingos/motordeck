// Sem imports de servidor: serve ao navegador também.
export const automationKinds = {
  stale: { label: 'Cartão parado', text: 'Cria uma tarefa de retorno quando uma negociação ou cota fica sem movimento.', unit: 'dias sem movimento', days: 7 },
  proposal_followup: { label: 'Cobrar proposta enviada', text: 'Cria uma tarefa quando uma proposta enviada segue sem resposta.', unit: 'dias após o envio', days: 3 },
  after_sale: { label: 'Pós-venda', text: 'Cria uma tarefa para ligar ao cliente depois que o negócio é fechado.', unit: 'dias após o fechamento', days: 30 },
} as const;
export type AutomationKind = keyof typeof automationKinds;
export const isAutomationKind = (value: unknown): value is AutomationKind => typeof value === 'string' && Object.hasOwn(automationKinds, value);
