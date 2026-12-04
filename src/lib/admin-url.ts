import { splitDomains } from './host-routing';

// Endereço do painel a partir do site: em domínios separados (ADMIN_SPLIT_DOMAINS) é admin.<domínio>; nos demais, /admin no mesmo endereço.
export function adminUrlFor(rawHost: string | null | undefined) {
  const host = (rawHost ?? '').trim().toLowerCase().replace(/:\d+$/, '');
  const base = host.replace(/^(www|admin)\./, '');
  return splitDomains().includes(base) ? `https://admin.${base}/admin` : '/admin';
}
