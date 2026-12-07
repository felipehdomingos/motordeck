import { areaGuard } from '@/lib/area-guard';
import { crmFailure, crmGuard, crmReply } from '@/lib/crm-api';
import { buildExport, isExportResource } from '@/lib/exports';

// GET /api/admin/export?resource=...&area=... -> arquivo CSV. Clientes valem para qualquer módulo; o resto é da área.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const resource = params.get('resource');
  if (!isExportResource(resource)) return crmReply({ message: 'Recurso inválido.' }, 400);
  const finance = resource === 'receivable' || resource === 'payable' || resource === 'commissions';
  const area = resource === 'clients' ? null : params.get('area');
  const guard = area === null ? await crmGuard(request, 'crm:read', false) : await areaGuard(request, area, false, finance ? 'finance' : undefined);
  if ('error' in guard) return guard.error;
  const areaId = 'area' in guard ? guard.area : 'vehicles';
  if (resource === 'deals' && areaId !== 'vehicles') return crmReply({ message: 'Negociações são da área de veículos.' }, 400);
  if (resource === 'quotas' && areaId !== 'consortium') return crmReply({ message: 'Cotas são da área de consórcio.' }, 400);
  try {
    const csv = await buildExport(guard.tenantId, resource, areaId);
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${resource}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'private, no-store' } });
  } catch (error) { return crmFailure(error); }
}
