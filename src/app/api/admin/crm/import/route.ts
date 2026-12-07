import { crmFailure, crmGuard, crmReply } from '@/lib/crm-api';
import { importClients } from '@/lib/import';

export async function POST(request: Request) {
  const guard = await crmGuard(request, 'crm:write', true);
  if ('error' in guard) return guard.error;
  const body = await request.json().catch(() => null) as { csv?: unknown } | null;
  if (!body || typeof body.csv !== 'string') return crmReply({ message: 'Envie o conteúdo do arquivo CSV.' }, 400);
  try { return crmReply(await importClients(guard.tenantId, body.csv)); } catch (error) { return crmFailure(error); }
}
