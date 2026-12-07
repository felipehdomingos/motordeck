import type { AdminPermission } from './admin-access';
import type { ModuleId } from './modules';

// Cada área (veículos, consórcio) tem o próprio módulo, permissões e rotas; os recursos do CRM são os mesmos nas duas.
export const areas = {
  vehicles: { label: 'Veículos', module: 'vehicles', base: '/admin/veiculos', read: 'vehicles:read', write: 'vehicles:write' },
  consortium: { label: 'Consórcio', module: 'consortium', base: '/admin/consorcio', read: 'consortium:read', write: 'consortium:write' },
} as const satisfies Record<string, { label: string; module: ModuleId; base: string; read: AdminPermission; write: AdminPermission }>;
export type AreaId = keyof typeof areas;
export const isArea = (value: unknown): value is AreaId => typeof value === 'string' && Object.hasOwn(areas, value);
