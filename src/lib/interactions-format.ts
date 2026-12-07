// Sem imports de servidor: serve ao navegador também.
export const channels = { whatsapp: 'WhatsApp', phone: 'Ligação', email: 'E-mail', visit: 'Visita', other: 'Outro' } as const;
export const messageTemplates: Record<'vehicles' | 'consortium', { id: string; label: string; text: string }[]> = {
  vehicles: [
    { id: 'hello', label: 'Primeiro contato', text: 'Olá, {nome}! Aqui é da loja. Vi seu interesse em um veículo e quero te ajudar. Posso te passar as opções?' },
    { id: 'visit', label: 'Confirmar visita', text: 'Oi, {nome}! Passando para confirmar sua visita para ver o veículo. Esse horário continua bom para você?' },
    { id: 'followup', label: 'Retorno da proposta', text: 'Oi, {nome}! Conseguiu avaliar a proposta que te enviei? Fico à disposição para ajustar o que for preciso.' },
  ],
  consortium: [
    { id: 'hello', label: 'Primeiro contato', text: 'Olá, {nome}! Aqui é do consórcio. Quero te mostrar como conquistar seu bem sem juros. Podemos conversar?' },
    { id: 'simulation', label: 'Enviar simulação', text: 'Oi, {nome}! Fiz a simulação do plano que conversamos. Posso te explicar a parcela e as chances de contemplação?' },
    { id: 'followup', label: 'Retorno da proposta', text: 'Oi, {nome}! Conseguiu avaliar a proposta de consórcio? Se quiser, ajusto o valor da carta ou da parcela.' },
  ],
};
