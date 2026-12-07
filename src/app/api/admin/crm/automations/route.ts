import { areaGuard } from '@/lib/area-guard';
import { listAutomations, saveAutomation } from '@/lib/automations';
import { crmFailure, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const guard = await areaGuard(request, new URL(request.url).searchParams.get('area'), false);
  if ('error' in guard) return guard.error;
  try { return crmReply(await listAutomations(guard.tenantId, guard.area)); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true);
  if ('error' in guard) return guard.error;
  try { await saveAutomation(guard.tenantId, guard.area, body); return crmReply({ ok: true }); } catch (error) { return crmFailure(error); }
}
