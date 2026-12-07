import { randomBytes } from 'node:crypto';
import { query } from './postgres';
import { digits } from './crm-format';

export class CrmError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export type CrmClient = { id: string; name: string; phone: string; email: string; city: string; state: string; zip: string; street: string; addressNumber: string; complement: string; neighborhood: string; source: string; notes: string; doNotContact: boolean; archived: boolean; createdAt: string; vehicleCount: number };
export type CrmSummary = { clients: number; clientVehicles: number; recentClients: CrmClient[] };

type ClientRow = { id: string; name: string; phone: string; email: string; city: string; state: string; zip: string; street: string; address_number: string; complement: string; neighborhood: string; source: string; notes: string; do_not_contact: boolean; archived: boolean; created_at: string; vehicle_count: number };
const id = () => randomBytes(12).toString('hex');
const text = (value: unknown, max: number, label: string, required = false) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length > max) throw new CrmError(`${label} passou de ${max} caracteres.`);
  if (required && !v) throw new CrmError(`Informe ${label.toLowerCase()}.`);
  return v;
};
const int = (value: unknown, label: string, min: number, max: number) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new CrmError(`${label} inválido.`);
  return n;
};
const cents = (value: unknown, label: string) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100_000_000_00) throw new CrmError(`${label} inválido.`);
  return n;
};

const toClient = (r: ClientRow): CrmClient => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, city: r.city, state: r.state, zip: r.zip, street: r.street, addressNumber: r.address_number, complement: r.complement, neighborhood: r.neighborhood, source: r.source, notes: r.notes, doNotContact: r.do_not_contact, archived: r.archived, createdAt: r.created_at, vehicleCount: Number(r.vehicle_count) });
const like = (q: string) => `%${q.replace(/[\\%_]/g, m => '\\' + m)}%`;
const clientSelect = `SELECT c.*, (SELECT count(*)::int FROM vehicles v WHERE v.owner_id = c.id) AS vehicle_count FROM crm_clients c`;

export async function listClients(tenantId: string, q = '', archived = false) {
  const term = q.trim().slice(0, 120);
  const rows = await query<ClientRow>(
    `${clientSelect} WHERE c.tenant_id = $1 AND c.archived = $2
       AND ($3 = '' OR c.name ILIKE $4 OR c.phone LIKE $5 OR c.email ILIKE $4 OR c.city ILIKE $4)
     ORDER BY lower(c.name), c.id LIMIT 500`,
    [tenantId, archived, term, like(term), `%${digits(term) || 'sem-digitos'}%`],
  );
  return rows.map(toClient);
}

export async function saveClient(tenantId: string, input: Record<string, unknown>) {
  const name = text(input.name, 120, 'Nome', true);
  const phone = digits(typeof input.phone === 'string' ? input.phone : '').replace(/^55(?=\d{10,11}$)/, '');
  if (!/^\d{10,11}$/.test(phone)) throw new CrmError('Informe o telefone com DDD.');
  const email = text(input.email, 160, 'E-mail').toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CrmError('E-mail inválido.');
  const zip = digits(typeof input.zip === 'string' ? input.zip : '');
  if (zip && zip.length !== 8) throw new CrmError('CEP deve ter 8 números.');
  const values = [name, phone, email, text(input.city, 100, 'Cidade'), text(input.state, 2, 'UF').toUpperCase(), zip, text(input.street, 160, 'Rua'), text(input.addressNumber, 20, 'Número'), text(input.complement, 100, 'Complemento'), text(input.neighborhood, 100, 'Bairro'), text(input.source, 60, 'Origem'), text(input.notes, 3000, 'Observações'), input.doNotContact === true];
  try {
    if (typeof input.id === 'string' && input.id) {
      const rows = await query<{ id: string }>(
        `UPDATE crm_clients SET name=$3, phone=$4, email=$5, city=$6, state=$7, zip=$8, street=$9, address_number=$10, complement=$11, neighborhood=$12, source=$13, notes=$14, do_not_contact=$15, updated_at=now()
         WHERE tenant_id=$1 AND id=$2 RETURNING id`, [tenantId, input.id, ...values]);
      if (!rows.length) throw new CrmError('Cliente não encontrado.', 404);
      return rows[0].id;
    }
    const newId = id();
    await query('INSERT INTO crm_clients (id, tenant_id, name, phone, email, city, state, zip, street, address_number, complement, neighborhood, source, notes, do_not_contact) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)', [newId, tenantId, ...values]);
    return newId;
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new CrmError('Já existe um cliente com este telefone.', 409);
    throw error;
  }
}

export async function archiveClient(tenantId: string, clientId: string, archived: boolean) {
  const rows = await query<{ id: string }>('UPDATE crm_clients SET archived=$3, updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING id', [tenantId, clientId, archived]);
  if (!rows.length) throw new CrmError('Cliente não encontrado.', 404);
}

export async function crmSummary(tenantId: string): Promise<CrmSummary> {
  const [row] = await query<{ clients: number; client_vehicles: number }>(
    `SELECT (SELECT count(*)::int FROM crm_clients WHERE tenant_id=$1 AND NOT archived) AS clients,
            (SELECT count(*)::int FROM vehicles WHERE tenant_id=$1 AND owner_id IS NOT NULL) AS client_vehicles`, [tenantId]);
  const recent = await query<ClientRow>(`${clientSelect} WHERE c.tenant_id = $1 AND NOT c.archived ORDER BY c.created_at DESC LIMIT 5`, [tenantId]);
  return { clients: row.clients, clientVehicles: row.client_vehicles, recentClients: recent.map(toClient) };
}

export async function clientExists(tenantId: string, clientId: string) {
  return (await query('SELECT 1 FROM crm_clients WHERE tenant_id=$1 AND id=$2', [tenantId, clientId])).length > 0;
}
