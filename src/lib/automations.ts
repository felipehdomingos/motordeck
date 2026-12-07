import { CrmError } from './crm';
import { todayBr } from './clean';
import type { AreaId } from './areas';
import { automationKinds, isAutomationKind, type AutomationKind } from './automations-format';
import { query } from './postgres';

export type Automation = { kind: AutomationKind; enabled: boolean; days: number };

export async function listAutomations(tenantId: string, area: AreaId): Promise<Automation[]> {
  const rows = await query<{ kind: AutomationKind; enabled: boolean; days: number }>('SELECT kind, enabled, days FROM crm_automations WHERE tenant_id = $1 AND area = $2', [tenantId, area]);
  return (Object.keys(automationKinds) as AutomationKind[]).map(kind => {
    const row = rows.find(r => r.kind === kind);
    return { kind, enabled: row?.enabled ?? false, days: row?.days ?? automationKinds[kind].days };
  });
}

export async function saveAutomation(tenantId: string, area: AreaId, input: Record<string, unknown>) {
  if (!isAutomationKind(input.kind)) throw new CrmError('Automação inválida.');
  const days = Number(input.days);
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new CrmError('Informe de 1 a 365 dias.');
  await query(`INSERT INTO crm_automations (tenant_id, area, kind, enabled, days) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (tenant_id, area, kind) DO UPDATE SET enabled = EXCLUDED.enabled, days = EXCLUDED.days, updated_at = now()`, [tenantId, area, input.kind, input.enabled === true, days]);
}

const newKey = `substr(replace(gen_random_uuid()::text, '-', ''), 1, 24)`;
const conflict = 'ON CONFLICT (tenant_id, auto_key) WHERE auto_key IS NOT NULL DO NOTHING';

// Executa as regras ligadas. Idempotente: cada tarefa tem uma chave (auto_key) e nunca é criada duas vezes pelo mesmo motivo.
export async function runAutomations(tenantId: string, area: AreaId) {
  const today = todayBr();
  for (const rule of (await listAutomations(tenantId, area)).filter(r => r.enabled)) {
    const p = [tenantId, area, today, rule.days];
    if (rule.kind === 'stale') {
      await query(area === 'vehicles'
        ? `INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, auto_key) SELECT ${newKey}, d.tenant_id, $2, d.client_id, 'Retomar contato: ' || c.name, $3::date, 'stale:' || d.id || ':' || d.updated_at::date
             FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 AND d.stage IN ('new','visit','proposal','negotiating') AND d.updated_at::date <= $3::date - $4::int LIMIT 100 ${conflict}`
        : `INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, auto_key) SELECT ${newKey}, q.tenant_id, $2, q.client_id, 'Retomar contato: ' || c.name, $3::date, 'stale:' || q.id || ':' || q.updated_at::date
             FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 AND q.status IN ('new','simulated','proposal','negotiating') AND q.updated_at::date <= $3::date - $4::int LIMIT 100 ${conflict}`, p);
    } else if (rule.kind === 'proposal_followup') {
      await query(`INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, auto_key) SELECT ${newKey}, p.tenant_id, $2, p.client_id, left('Cobrar resposta da proposta: ' || p.title, 160), $3::date, 'prop:' || p.id || ':' || p.updated_at::date
        FROM crm_proposals p WHERE p.tenant_id = $1 AND p.area = $2 AND p.status = 'sent' AND p.updated_at::date <= $3::date - $4::int LIMIT 100 ${conflict}`, p);
    } else {
      // Só fechamentos recentes (até 30 dias além do prazo), para não despejar o histórico antigo de uma vez.
      await query(area === 'vehicles'
        ? `INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, auto_key) SELECT ${newKey}, d.tenant_id, $2, d.client_id, 'Pós-venda: ' || c.name, d.updated_at::date + $4::int, 'after:' || d.id
             FROM vehicle_deals d JOIN crm_clients c ON c.id = d.client_id WHERE d.tenant_id = $1 AND d.stage = 'won' AND d.updated_at::date + $4::int >= $3::date - 30 LIMIT 100 ${conflict}`
        : `INSERT INTO crm_tasks (id, tenant_id, area, client_id, title, due_date, auto_key) SELECT ${newKey}, q.tenant_id, $2, q.client_id, 'Pós-venda: ' || c.name, q.updated_at::date + $4::int, 'after:' || q.id
             FROM consortium_quotas q JOIN crm_clients c ON c.id = q.client_id WHERE q.tenant_id = $1 AND q.status = 'contracted' AND q.updated_at::date + $4::int >= $3::date - 30 LIMIT 100 ${conflict}`, p);
    }
  }
}
