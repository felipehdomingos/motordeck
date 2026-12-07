import { areaGuard } from '@/lib/area-guard';
import { crmFailure, crmReply } from '@/lib/crm-api';
import { deleteProposal, listProposals, saveProposal } from '@/lib/proposals';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const guard = await areaGuard(request, params.get('area'), false);
  if ('error' in guard) return guard.error;
  try { return crmReply(await listProposals(guard.tenantId, guard.area, params.get('status') ?? '')); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true);
  if ('error' in guard) return guard.error;
  try {
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteProposal(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
    return crmReply({ id: await saveProposal(guard.tenantId, guard.area, body) });
  } catch (error) { return crmFailure(error); }
}
