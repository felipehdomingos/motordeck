import { areaGuard } from '@/lib/area-guard';
import { commissionToPayable, deleteCommission, listCommissions, saveCommission, setCommissionStatus } from '@/lib/commissions';
import { crmFailure, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const guard = await areaGuard(request, params.get('area'), false, 'finance');
  if ('error' in guard) return guard.error;
  try { return crmReply(await listCommissions(guard.tenantId, guard.area, params.get('status') ?? '')); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true, 'finance');
  if ('error' in guard) return guard.error;
  try {
    if (typeof body.id === 'string') {
      if (body.action === 'delete') { await deleteCommission(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
      if (body.action === 'status') { await setCommissionStatus(guard.tenantId, guard.area, body.id, body.status, body.paidAt); return crmReply({ ok: true }); }
      if (body.action === 'payable') { await commissionToPayable(guard.tenantId, guard.area, body.id, body.dueDate); return crmReply({ ok: true }); }
    }
    return crmReply({ id: await saveCommission(guard.tenantId, guard.area, body) });
  } catch (error) { return crmFailure(error); }
}
