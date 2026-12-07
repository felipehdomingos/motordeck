import { areaGuard } from '@/lib/area-guard';
import { getAdminSession } from '@/lib/admin-access';
import { crmFailure, crmReply } from '@/lib/crm-api';
import { deleteInteraction, listInteractions, saveInteraction } from '@/lib/interactions';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const guard = await areaGuard(request, params.get('area'), false);
  if ('error' in guard) return guard.error;
  const clientId = params.get('clientId') ?? '';
  try { return crmReply(await listInteractions(guard.tenantId, guard.area, /^[a-f0-9]{24}$/.test(clientId) ? clientId : '')); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true);
  if ('error' in guard) return guard.error;
  try {
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteInteraction(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
    const session = await getAdminSession(request.headers);
    return crmReply({ id: await saveInteraction(guard.tenantId, guard.area, session?.name ?? '', body) });
  } catch (error) { return crmFailure(error); }
}
