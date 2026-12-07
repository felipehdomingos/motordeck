import { areaGuard } from '@/lib/area-guard';
import { crmFailure, crmReply } from '@/lib/crm-api';
import { deleteEntry, listEntries, saveEntry, settleEntry } from '@/lib/finance';
import { isFinanceKind } from '@/lib/finance-format';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const guard = await areaGuard(request, params.get('area'), false, 'finance');
  if ('error' in guard) return guard.error;
  const kind = params.get('kind');
  if (!isFinanceKind(kind)) return crmReply({ message: 'Tipo inválido.' }, 400);
  try { return crmReply(await listEntries(guard.tenantId, guard.area, kind, params.get('q') ?? '', params.get('status') ?? '')); } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  const guard = await areaGuard(request, body.area, true, 'finance');
  if ('error' in guard) return guard.error;
  try {
    if (body.action === 'delete' && typeof body.id === 'string') { await deleteEntry(guard.tenantId, guard.area, body.id); return crmReply({ ok: true }); }
    if (body.action === 'settle' && typeof body.id === 'string') { await settleEntry(guard.tenantId, guard.area, body.id, { paid: body.paid !== false, paidAt: body.paidAt, paidCents: body.paidCents }); return crmReply({ ok: true }); }
    if (!isFinanceKind(body.kind)) return crmReply({ message: 'Tipo inválido.' }, 400);
    return crmReply({ id: await saveEntry(guard.tenantId, guard.area, body.kind, body) });
  } catch (error) { return crmFailure(error); }
}
