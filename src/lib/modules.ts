// Módulos que a plataforma vende. Sem imports de servidor: serve ao navegador também.
export const modules = {
  vehicles: { label: 'Veículos', text: 'Catálogo no site, estoque e cadastro com consulta de placa.' },
  consortium: { label: 'Consórcio', text: 'Cotas, simulações da administradora e acompanhamento das propostas.' },
} as const;
export type ModuleId = keyof typeof modules;
export const moduleIds = Object.keys(modules) as ModuleId[];
export const isModuleId = (value: unknown): value is ModuleId => typeof value === 'string' && Object.hasOwn(modules, value);
export const cleanModules = (value: unknown): ModuleId[] => Array.isArray(value) ? moduleIds.filter(id => value.includes(id)) : [];
