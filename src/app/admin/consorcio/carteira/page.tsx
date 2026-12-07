import { headers } from 'next/headers';
import Link from 'next/link';
import PageHeader from '@/components/admin/page-header';
import { brl } from '@/lib/consortium-format';
import { loadPortfolio, portfolioLabel } from '@/lib/portfolio';
import { pageGuard } from '@/lib/module-access';
import { whatsappLink } from '@/lib/whatsapp';

export default async function PortfolioPage() {
  const { tenantId } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  const data = await loadPortfolio(tenantId, 'consortium').catch(() => null);
  const header = <PageHeader title="Carteira de Consórcio" text="Clientes que já fecharam negócio nesta área: base para pós-venda e novas ofertas."/>;
  if (!data) return <>{header}<p className="adm-note adm-note-warn" role="alert">Não foi possível carregar a carteira agora. Tente novamente em instantes.</p></>;
  return <>{header}
    <div className="adm-metrics">
      <div className="adm-metric"><p>Clientes na carteira</p><strong>{data.clients}</strong></div>
      <div className="adm-metric"><p>{portfolioLabel('consortium')}</p><strong>{data.rows.length}</strong></div>
      <div className="adm-metric"><p>Valor total</p><strong>{brl(data.totalCents)}</strong></div>
    </div>
    <section className="adm-card adm-gap">
      {data.rows.length === 0 ? <p className="adm-empty adm-empty-flat">Ainda não há negócios fechados. Eles aparecem aqui quando uma negociação ou cota chega à etapa final no <Link className="adm-link" href="/admin/consorcio/funil">funil</Link>.</p>
        : <div className="adm-table-wrap" tabIndex={0} aria-label="Carteira de clientes"><table className="adm-table">
          <thead><tr><th>Cliente</th><th>Negócio</th><th className="adm-num">Valor</th><th>Desde</th><th><span className="adm-sr">Contato</span></th></tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.id}>
            <th scope="row">{row.client}<small>{row.phone}</small></th><td>{row.title}{row.detail && <small>{row.detail}</small>}</td>
            <td className="adm-num">{brl(row.valueCents)}</td><td>{row.since.split('-').reverse().join('/')}</td>
            <td><a className="adm-btn adm-btn-ghost" href={whatsappLink(row.phone)} target="_blank" rel="noreferrer">WhatsApp</a></td></tr>)}</tbody></table></div>}
    </section></>;
}
