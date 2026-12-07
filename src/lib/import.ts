import { CrmError, saveClient } from './crm';
import { parseCsv } from './csv';

export type ImportResult = { total: number; created: number; skipped: number; errors: { line: number; message: string }[] };
const MAX_ROWS = 1000;
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]/g, '');
const aliases: Record<string, string> = { nome: 'name', cliente: 'name', telefone: 'phone', celular: 'phone', whatsapp: 'phone', fone: 'phone', email: 'email', cidade: 'city', uf: 'state', estado: 'state', cep: 'zip', rua: 'street', endereco: 'street', numero: 'addressNumber', complemento: 'complement', bairro: 'neighborhood', origem: 'source', observacoes: 'notes', obs: 'notes' };

export async function importClients(tenantId: string, csv: string): Promise<ImportResult> {
  if (csv.length > 1_000_000) throw new CrmError('Arquivo grande demais (máximo 1 MB).');
  const rows = parseCsv(csv);
  if (rows.length < 2) throw new CrmError('O arquivo precisa ter o cabeçalho e ao menos um cliente.');
  const fields = rows[0].map(h => aliases[norm(h)] ?? '');
  if (!fields.includes('name') || !fields.includes('phone')) throw new CrmError('O cabeçalho precisa ter as colunas Nome e Telefone.');
  if (rows.length - 1 > MAX_ROWS) throw new CrmError(`Importe até ${MAX_ROWS} clientes por vez.`);
  const result: ImportResult = { total: rows.length - 1, created: 0, skipped: 0, errors: [] };
  for (let i = 1; i < rows.length; i++) {
    const input: Record<string, string> = {};
    rows[i].forEach((cell, index) => { if (fields[index]) input[fields[index]] = cell.trim(); });
    try { await saveClient(tenantId, input); result.created++; }
    catch (error) {
      if (error instanceof CrmError && error.status === 409) result.skipped++;
      else if (error instanceof CrmError) result.errors.push({ line: i + 1, message: error.message });
      else throw error;
    }
  }
  return result;
}
