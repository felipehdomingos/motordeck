import { redirect } from 'next/navigation';
import { getAdminSession, hasPermission, type AdminPermission, type AdminSession } from './admin-access';
import { cleanModules, type ModuleId } from './modules';
import { getTenant } from './tenant';

export async function tenantModules(headers: Headers): Promise<ModuleId[]> {
  return cleanModules((await getTenant(headers))?.modules);
}

// O CRM de clientes serve a qualquer módulo contratado.
export const hasAnyModule = (active: ModuleId[]) => active.length > 0;

// Para páginas do painel: exige sessão, módulo liberado e permissão. Sem isso volta ao início do painel,
// que só aponta para destinos que o usuário pode abrir (ver app/admin/page.tsx).
export async function pageGuard(headers: Headers, rule: { module?: ModuleId; permission?: AdminPermission }): Promise<{ session: AdminSession; tenantId: string; modules: ModuleId[] }> {
  const [session, active] = await Promise.all([getAdminSession(headers), tenantModules(headers)]);
  if (!session?.tenantId) redirect('/login?next=/admin');
  if (rule.module ? !active.includes(rule.module) : !hasAnyModule(active)) redirect('/admin');
  if (rule.permission && !hasPermission(session, rule.permission)) redirect('/admin');
  return { session, tenantId: session.tenantId, modules: active };
}
