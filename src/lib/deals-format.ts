// Etapas do funil de veículos. Sem imports de servidor: serve ao navegador também.
export const dealStages = { new: 'Novo contato', visit: 'Visita / test drive', proposal: 'Proposta', negotiating: 'Negociação', won: 'Vendido', lost: 'Perdido' } as const;
export type DealStage = keyof typeof dealStages;
export const openDealStages = ['new', 'visit', 'proposal', 'negotiating'] as const;
