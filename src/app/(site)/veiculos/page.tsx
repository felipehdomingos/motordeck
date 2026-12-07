import Inventory from '@/components/store/inventory';
import { PageTitle } from '@/components/store/ui';
import { listPublished } from '@/lib/vehicle-storage';
import { requireTenant } from '@/lib/tenant-page';

export const metadata = { title: 'Estoque de veículos em Suzano' };
export const dynamic = 'force-dynamic';

type Params = { q?: string; marca?: string; modelo?: string; pmin?: string; pmax?: string; amin?: string; amax?: string };
const clean = (value: string | undefined, max = 80) => (value ?? '').slice(0, max);
const num = (value: string | undefined) => /^\d{1,9}$/.test(value ?? '') ? value! : '';

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const [tenant, p] = await Promise.all([requireTenant(), searchParams]);
  const inventory = await listPublished(tenant.id);
  const initial = { q: clean(p.q), marca: clean(p.marca), modelo: clean(p.modelo), pmin: num(p.pmin), pmax: num(p.pmax), amin: num(p.amin), amax: num(p.amax) };
  return <div className="container st-page"><PageTitle light="Nosso" bold="Estoque" text="Veículos particulares com atendimento direto. Filtre, compare e fale comigo quando encontrar o seu."/><Inventory all={inventory} initial={initial}/></div>;
}
