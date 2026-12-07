import { deleteDeal, listDeals, moveDeal, saveDeal } from '@/lib/deals';
import { crmFailure, crmGuard, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const guard = await crmGuard(request, 'vehicles:read', false, 'vehicles');
  if ('error' in guard) return guard.error;
  try { return crmReply(await listDeals(guard.tenantId)); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const guard = await crmGuard(request, 'vehicles:write', true, 'vehicles');
  if ('error' in guard) return guard.error;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  try {
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteDeal(guard.tenantId, body.id); return crmReply({ ok: true }); }
    if (body.action === 'move' && typeof body.id === 'string') { await moveDeal(guard.tenantId, body.id, body.stage); return crmReply({ ok: true }); }
    return crmReply({ id: await saveDeal(guard.tenantId, body) });
  } catch (error) { return crmFailure(error); }
}
