import { CrmError } from './crm';
import { brl } from './consortium-format';
import { toCsv } from './csv';
import { isArea, type AreaId } from './areas';
import { query } from './postgres';

export const exportResources = ['clients', 'deals', 'quotas', 'proposals', 'receivable', 'payable', 'commissions'] as const;
export type ExportResource = typeof exportResources[number];
export const isExportResource = (value: unknown): value is ExportResource => typeof value === 'string' && (exportResources as readonly string[]).includes(value);
const money = (v: string | null) => v === null ? '' : brl(Number(v));
const date = (iso: string | null) => iso ? iso.split('-').reverse().join('/') : '';

type R = Record<string, string | null>;
export async function buildExport(tenantId: string, resource: ExportResource, area: AreaId): Promise<string> {
  if (!isArea(area)) throw new CrmError('Área inválida.');
  switch (resource) {
    case 'clients': {
      const rows = await query<R>(`SELECT name, phone, email, city, state, zip, street, address_number, neighborhood, source, notes, do_not_contact::text AS dnc FROM crm_clients WHERE tenant_id = $1 AND NOT archived ORDER BY lower(name)`, [tenantId]);
      return toCsv(['Nome', 'Telefone', 'E-mail', 'Cidade', 'UF', 'CEP', 'Rua', 'Número', 'Bairro', 'Origem', 'Observações', 'Não contatar'], rows.map(r => [r.name, r.phone, r.email, r.city, r.state, r.zip, r.street, r.address_number, r.neighborhood, r.source, r.notes, r.dnc === 'true' ? 'sim' : '']));
    }
    case 'deals': {
      const rows = await query<R>(`SELECT c.name, c.phone, d.interest, d.stage, d.value_cents::text AS value, to_char(d.next_return, 'YYYY-MM-DD') AS next_return, d.lost_reason, d.notes FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 ORDER BY d.created_at DESC`, [tenantId]);
      return toCsv(['Cliente', 'Telefone', 'Veículo de interesse', 'Etapa', 'Valor', 'Próximo retorno', 'Motivo da perda', 'Observações'], rows.map(r => [r.name, r.phone, r.interest, r.stage, money(r.value), date(r.next_return), r.lost_reason, r.notes]));
    }
    case 'quotas': {
      const rows = await query<R>(`SELECT c.name, c.phone, q.administrator, q.segment, q.plan, q.group_code, q.credit_cents::text AS credit, q.term_months::text AS term, q.installment_cents::text AS inst, q.bid_cents::text AS bid, q.status, to_char(q.next_return, 'YYYY-MM-DD') AS next_return, to_char(q.contemplation_date, 'YYYY-MM-DD') AS contemplation FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 ORDER BY q.created_at DESC`, [tenantId]);
      return toCsv(['Cliente', 'Telefone', 'Administradora', 'Segmento', 'Plano', 'Grupo', 'Carta', 'Prazo (meses)', 'Parcela', 'Lance', 'Etapa', 'Próximo retorno', 'Contemplação'], rows.map(r => [r.name, r.phone, r.administrator, r.segment, r.plan, r.group_code, money(r.credit), r.term, money(r.inst), money(r.bid), r.status, date(r.next_return), date(r.contemplation)]));
    }
    case 'proposals': {
      const rows = await query<R>(`SELECT c.name, p.title, p.description, p.value_cents::text AS value, to_char(p.valid_until, 'YYYY-MM-DD') AS valid, p.status FROM crm_proposals p JOIN crm_clients c ON c.id = p.client_id WHERE p.tenant_id = $1 AND p.area = $2 ORDER BY p.created_at DESC`, [tenantId, area]);
      return toCsv(['Cliente', 'Proposta', 'Descrição', 'Valor', 'Válida até', 'Situação'], rows.map(r => [r.name, r.title, r.description, money(r.value), date(r.valid), r.status]));
    }
    case 'receivable': case 'payable': {
      const rows = await query<R>(`SELECT f.description, f.party, c.name AS client, f.category, f.amount_cents::text AS amount, to_char(f.due_date, 'YYYY-MM-DD') AS due, to_char(f.paid_at, 'YYYY-MM-DD') AS paid, f.paid_cents::text AS paid_cents FROM finance_entries f LEFT JOIN crm_clients c ON c.id = f.client_id WHERE f.tenant_id = $1 AND f.area = $2 AND f.kind = $3 ORDER BY f.due_date`, [tenantId, area, resource]);
      return toCsv(['Descrição', resource === 'payable' ? 'Fornecedor' : 'Pagador', 'Cliente', 'Categoria', 'Valor', 'Vencimento', 'Baixa em', 'Valor da baixa'], rows.map(r => [r.description, r.party, r.client, r.category, money(r.amount), date(r.due), date(r.paid), money(r.paid_cents)]));
    }
    case 'commissions': {
      const rows = await query<R>(`SELECT m.seller, m.description, c.name AS client, m.base_cents::text AS base, m.percent_bp::text AS bp, m.amount_cents::text AS amount, m.status, to_char(m.paid_at, 'YYYY-MM-DD') AS paid FROM commissions m LEFT JOIN crm_clients c ON c.id = m.client_id WHERE m.tenant_id = $1 AND m.area = $2 ORDER BY m.created_at DESC`, [tenantId, area]);
      return toCsv(['Vendedor', 'Descrição', 'Cliente', 'Base', 'Percentual', 'Valor', 'Situação', 'Paga em'], rows.map(r => [r.seller, r.description, r.client, money(r.base), `${Number(r.bp) / 100}%`, money(r.amount), r.status, date(r.paid)]));
    }
  }
}
