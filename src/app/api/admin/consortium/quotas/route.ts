import { contemplationHistory, deleteQuota, getQuota, listQuotas, moveQuota, saveQuota } from '@/lib/consortium';
import { crmFailure, crmGuard, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const guard = await crmGuard(request, 'consortium:read', false, 'consortium');
  if ('error' in guard) return guard.error;
  const params = new URL(request.url).searchParams;
  try {
    if (params.get('history')) return crmReply(await contemplationHistory(guard.tenantId));
    const id = params.get('id');
    if (id) { const quota = await getQuota(guard.tenantId, id); return quota ? crmReply(quota) : crmReply({ message: 'Cota não encontrada.' }, 404); }
    return crmReply(await listQuotas(guard.tenantId, params.get('q') ?? '', params.get('status') ?? ''));
  } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const guard = await crmGuard(request, 'consortium:write', true, 'consortium');
  if ('error' in guard) return guard.error;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  try {
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteQuota(guard.tenantId, body.id); return crmReply({ ok: true }); }
    if (body.action === 'move' && typeof body.id === 'string') { await moveQuota(guard.tenantId, body.id, body.status); return crmReply({ ok: true }); }
    return crmReply({ id: await saveQuota(guard.tenantId, body) });
  } catch (error) { return crmFailure(error); }
}
