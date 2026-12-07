import { areaGuard } from '@/lib/area-guard';
import { crmFailure, crmReply } from '@/lib/crm-api';
import { listTeam } from '@/lib/team';

export async function GET(request: Request) {
  const guard = await areaGuard(request, new URL(request.url).searchParams.get('area'), false);
  if ('error' in guard) return guard.error;
  try { return crmReply(await listTeam(guard.tenantId)); } catch (error) { return crmFailure(error); }
}
