import { headers } from 'next/headers';
import Link from 'next/link';
import PageHeader from '@/components/admin/page-header';
import { hasPermission } from '@/lib/admin-access';
import { brl } from '@/lib/consortium-format';
import { pageGuard } from '@/lib/module-access';
import { teamStats } from '@/lib/team';

export default async function TeamPage() {
  const { session, tenantId } = await pageGuard(await headers(), { module: 'consortium', permission: 'consortium:read' });
  const seeFinance = hasPermission(session, 'finance:read');
  const data = await teamStats(tenantId, 'consortium').catch(() => null);
  const header = <PageHeader title="Equipe de Consórcio" text="Quem está cuidando de cada negócio e o resultado de cada responsável." actions={hasPermission(session, 'users:manage') && <Link className="adm-btn adm-btn-ghost" href="/admin/usuarios">Gerenciar acessos</Link>}/>;
  if (!data) return <>{header}<p className="adm-note adm-note-warn" role="alert">Não foi possível carregar a equipe agora.</p></>;
  return <>{header}
    {data.unassigned > 0 && <p className="adm-note adm-note-warn" role="status">{data.unassigned} {data.unassigned === 1 ? 'negócio em andamento está' : 'negócios em andamento estão'} sem responsável. Defina o responsável ao editar o cartão.</p>}
    <section className="adm-card adm-gap">
      {data.rows.length === 0 ? <p className="adm-empty adm-empty-flat">Nenhum responsável ainda. Convide a equipe em Acessos e escolha o responsável em cada negócio.</p>
        : <div className="adm-table-wrap" tabIndex={0} aria-label="Desempenho da equipe"><table className="adm-table">
          <thead><tr><th>Responsável</th><th className="adm-num">Em andamento</th><th className="adm-num">Fechados</th><th className="adm-num">Valor fechado</th>{seeFinance && <><th className="adm-num">Comissão a pagar</th><th className="adm-num">Comissão paga</th></>}</tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.seller}><th scope="row">{row.seller}</th><td className="adm-num">{row.open}</td><td className="adm-num">{row.won}</td><td className="adm-num">{brl(row.wonCents)}</td>
            {seeFinance && <><td className="adm-num">{brl(row.commissionOpenCents)}</td><td className="adm-num">{brl(row.commissionPaidCents)}</td></>}</tr>)}</tbody></table></div>}
    </section></>;
}
