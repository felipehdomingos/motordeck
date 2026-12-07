import { getAdminSession, hasPermission, type AdminPermission } from '@/lib/admin-access';
import { CrmError } from '@/lib/crm';
import { isSameOrigin } from '@/lib/origin';
import { hasAnyModule, tenantModules } from '@/lib/module-access';
import type { ModuleId } from '@/lib/modules';

const headers = { 'Cache-Control': 'private, no-store' };
export const crmReply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const fail = (message: string, status: number) => crmReply({ message }, status);

// Valida sessão, permissão, tenant e (em escrita) a origem. Devolve o tenant ou a resposta de erro.
export async function crmGuard(request: Request, permission: AdminPermission, write: boolean, module?: ModuleId) {
  const session = await getAdminSession(request.headers);
  if (!session) return { error: fail('Sessão administrativa necessária.', 401) };
  if (!hasPermission(session, permission) || !session.tenantId) return { error: fail('Seu usuário não tem permissão para esta ação.', 403) };
  const active = await tenantModules(request.headers);
  if (module ? !active.includes(module) : !hasAnyModule(active)) return { error: fail('Este recurso não está liberado para o seu plano.', 403) };
  if (write && !isSameOrigin(request)) return { error: fail('Origem inválida.', 403) };
  return { tenantId: session.tenantId };
}

export function crmFailure(error: unknown) {
  if (error instanceof CrmError) return fail(error.message, error.status);
  return fail('Não foi possível concluir a operação no banco.', 503);
}
