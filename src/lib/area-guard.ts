import { crmGuard } from './crm-api';
import { areas, isArea, type AreaId } from './areas';

// Guarda das rotas por área: valida a área pedida, o módulo contratado e a permissão (da área ou de financeiro).
export async function areaGuard(request: Request, area: unknown, write: boolean, permission?: 'finance'): Promise<{ error: Response } | { tenantId: string; area: AreaId }> {
  if (!isArea(area)) return { error: Response.json({ message: 'Área inválida.' }, { status: 400 }) };
  const rule = areas[area];
  const guard = await crmGuard(request, permission === 'finance' ? (write ? 'finance:write' : 'finance:read') : (write ? rule.write : rule.read), write, rule.module);
  if (guard.error) return { error: guard.error };
  return { tenantId: guard.tenantId, area };
}
