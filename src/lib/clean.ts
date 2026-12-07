import { randomBytes } from 'node:crypto';
import { CrmError } from './crm';

export const newId = () => randomBytes(12).toString('hex');
export function cleanText(value: unknown, max: number, label: string, required = false) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length > max) throw new CrmError(`${label} passou de ${max} caracteres.`);
  if (required && !v) throw new CrmError(`Informe ${label.toLowerCase()}.`);
  return v;
}
export function cleanDate(value: unknown, label: string, required = false) {
  const v = typeof value === 'string' ? value : '';
  if (!v) { if (required) throw new CrmError(`Informe ${label.toLowerCase()}.`); return null; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new CrmError(`${label} inválida.`);
  return v;
}
export function cleanCents(value: unknown, label: string, required = false) {
  if (value === null || value === undefined || value === '') { if (required) throw new CrmError(`Informe ${label.toLowerCase()}.`); return null; }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100_000_000_00) throw new CrmError(`${label} inválido.`);
  return n;
}
export const todayBr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
