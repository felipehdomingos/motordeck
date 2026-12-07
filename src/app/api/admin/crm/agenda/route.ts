import { areaGuard } from '@/lib/area-guard';
import { completeTask, deleteTask, loadAgenda, saveTask } from '@/lib/agenda';
import { crmFailure, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const guard = await areaGuard(request, new URL(request.url).searchParams.get('area'), false);
  if ('error' in guard) return guard.error;
  try { return crmReply(await loadAgenda(guard.tenantId, guard.area)); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true);
  if ('error' in guard) return guard.error;
  try {
    if (body.action === 'complete' && typeof body.id === 'string') { await completeTask(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteTask(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
    return crmReply({ id: await saveTask(guard.tenantId, guard.area, body) });
  } catch (error) { return crmFailure(error); }
}
