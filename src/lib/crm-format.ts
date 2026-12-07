// Constantes e formatação do modo CRM. Sem imports de servidor: pode ir para o navegador.
export const vehicleKinds = { intermediary: 'Intermediação particular', owned: 'Veículo próprio', partner: 'Parceiro', wholesale: 'Repasse' } as const;
export const clientSources = ['Instagram', 'Facebook', 'WhatsApp', 'Google', 'Indicação', 'Outros'] as const;
export type VehicleKind = keyof typeof vehicleKinds;

export const digits = (value: string) => value.replace(/\D/g, '');
export function formatPhone(value: string) {
  const d = digits(value).replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value;
}
