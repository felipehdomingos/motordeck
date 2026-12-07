import { crmGuard, crmReply } from '@/lib/crm-api';

// Consulta o ViaCEP pelo servidor: o navegador não fala com terceiros e só o CEP (dado público) sai daqui.
export async function GET(request: Request) {
  const guard = await crmGuard(request, 'crm:read', false);
  if ('error' in guard) return guard.error;
  const cep = (new URL(request.url).searchParams.get('cep') ?? '').replace(/\D/g, '');
  if (cep.length !== 8) return crmReply({ message: 'Informe o CEP com 8 números.' }, 400);
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw new Error('viacep');
    const data = await response.json() as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
    if (data.erro) return crmReply({ message: 'CEP não encontrado.' }, 404);
    return crmReply({ street: data.logradouro ?? '', neighborhood: data.bairro ?? '', city: data.localidade ?? '', state: data.uf ?? '' });
  } catch {
    return crmReply({ message: 'Não foi possível consultar o CEP agora. Preencha o endereço à mão.' }, 502);
  }
}
