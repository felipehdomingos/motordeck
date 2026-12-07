import { archiveClient, listClients, saveClient } from '@/lib/crm';
import { crmFailure, crmGuard, crmReply } from '@/lib/crm-api';

export async function GET(request: Request) {
  const guard = await crmGuard(request, 'crm:read', false);
  if ('error' in guard) return guard.error;
  const params = new URL(request.url).searchParams;
  try {
    return crmReply(await listClients(guard.tenantId, params.get('q') ?? '', params.get('archived') === '1'));
  } catch (error) { return crmFailure(error); }
}

export async function POST(request: Request) {
  const guard = await crmGuard(request, 'crm:write', true);
  if ('error' in guard) return guard.error;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return crmReply({ message: 'Dados inválidos.' }, 400);
  try {
    if (body.action === 'archive' && typeof body.id === 'string') { await archiveClient(guard.tenantId, body.id, body.archived !== false); return crmReply({ ok: true }); }
    return crmReply({ id: await saveClient(guard.tenantId, body) });
  } catch (error) { return crmFailure(error); }
}
