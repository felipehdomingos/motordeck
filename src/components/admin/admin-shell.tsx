'use client';

import { type ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowDownToLine, Users, Zap, ChartColumn, MessageCircle, BadgePercent, Briefcase, ArrowUpFromLine, CalendarDays, CarFront, FileText, ContactRound, Kanban, Landmark, ExternalLink, LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, ShieldCheck, Sun, X, type LucideIcon } from 'lucide-react';

// Para criar uma nova área do painel: adicione uma entrada aqui (e a página em src/app/admin/<área>).
// `permission` esconde o item de quem não pode usar; sem ele, todo usuário do painel vê.
type NavItem = { href: string; label: string; icon: LucideIcon; permission?: string; module?: string; exact?: boolean };
type NavSection = { title: string; items: NavItem[] };
const sections: NavSection[] = [
  { title: 'Principal', items: [
    { href: '/admin', label: 'Visão geral', icon: LayoutDashboard, exact: true },
  ] },
  { title: 'Veículos', items: [
    { href: '/admin/veiculos/painel', label: 'Painel', icon: LayoutDashboard, permission: 'vehicles:read', module: 'vehicles', exact: true },
    { href: '/admin/veiculos/funil', label: 'Funil', icon: Kanban, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/propostas', label: 'Propostas', icon: FileText, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/agenda', label: 'Agenda', icon: CalendarDays, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/contas-a-receber', label: 'Contas a receber', icon: ArrowDownToLine, permission: 'finance:read', module: 'vehicles' },
    { href: '/admin/veiculos/contas-a-pagar', label: 'Contas a pagar', icon: ArrowUpFromLine, permission: 'finance:read', module: 'vehicles' },
    { href: '/admin/veiculos/carteira', label: 'Carteira', icon: Briefcase, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/comissoes', label: 'Comissões', icon: BadgePercent, permission: 'finance:read', module: 'vehicles' },
    { href: '/admin/veiculos/atendimento', label: 'Atendimento', icon: MessageCircle, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/relatorios', label: 'Relatórios', icon: ChartColumn, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/equipe', label: 'Equipe', icon: Users, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos/automacoes', label: 'Automações', icon: Zap, permission: 'vehicles:read', module: 'vehicles' },
    { href: '/admin/veiculos', label: 'Estoque', icon: CarFront, permission: 'vehicles:read', module: 'vehicles', exact: true },
  ] },
  { title: 'Consórcio', items: [
    { href: '/admin/consorcio', label: 'Painel', icon: LayoutDashboard, permission: 'consortium:read', module: 'consortium', exact: true },
    { href: '/admin/consorcio/funil', label: 'Funil', icon: Kanban, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/propostas', label: 'Propostas', icon: FileText, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/agenda', label: 'Agenda', icon: CalendarDays, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/contas-a-receber', label: 'Contas a receber', icon: ArrowDownToLine, permission: 'finance:read', module: 'consortium' },
    { href: '/admin/consorcio/contas-a-pagar', label: 'Contas a pagar', icon: ArrowUpFromLine, permission: 'finance:read', module: 'consortium' },
    { href: '/admin/consorcio/carteira', label: 'Carteira', icon: Briefcase, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/comissoes', label: 'Comissões', icon: BadgePercent, permission: 'finance:read', module: 'consortium' },
    { href: '/admin/consorcio/atendimento', label: 'Atendimento', icon: MessageCircle, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/relatorios', label: 'Relatórios', icon: ChartColumn, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/equipe', label: 'Equipe', icon: Users, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/automacoes', label: 'Automações', icon: Zap, permission: 'consortium:read', module: 'consortium' },
    { href: '/admin/consorcio/cotas', label: 'Cotas', icon: Landmark, permission: 'consortium:read', module: 'consortium' },
  ] },
  { title: 'Clientes', items: [
    { href: '/admin/clientes', label: 'Cadastro de clientes', icon: ContactRound, permission: 'crm:read', module: 'any' },
  ] },
  { title: 'Administração', items: [
    { href: '/admin/usuarios', label: 'Acessos e permissões', icon: ShieldCheck, permission: 'users:manage' },
  ] },
];

export type ShellUser = { name: string; email: string; roleLabel: string; permissions: string[]; owner: boolean };

export default function AdminShell({ user, tenantName, siteUrl, modules, children }: { user: ShellUser; tenantName: string; siteUrl: string; modules: string[]; children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [drawerPath, setDrawerPath] = useState(pathname);

  // Lembra se o menu estava recolhido.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setCollapsed(localStorage.getItem('admin-sidebar') === 'collapsed'); setDark(localStorage.getItem('admin-theme') === 'dark'); }, []);
  // Fecha a gaveta do celular ao trocar de página.
  if (drawerPath !== pathname) { setDrawerPath(pathname); setOpen(false); }

  const toggle = () => setCollapsed(current => { localStorage.setItem('admin-sidebar', current ? 'open' : 'collapsed'); return !current; });
  const licensed = (item: NavItem) => !item.module || (item.module === 'any' ? modules.length > 0 : modules.includes(item.module));
  const allowed = (item: NavItem) => licensed(item) && (!item.permission || user.owner || user.permissions.includes(item.permission));
  const active = (item: NavItem) => item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const toggleTheme = () => setDark(current => { localStorage.setItem('admin-theme', current ? 'light' : 'dark'); return !current; });
  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.assign('/login'); }
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U';

  return <div className={`adm-app${collapsed ? ' is-collapsed' : ''}${open ? ' is-open' : ''}`} data-theme={dark ? 'dark' : 'light'}>
    <header className="adm-topbar">
      <button type="button" className="adm-icon-btn" aria-label="Abrir menu" aria-expanded={open} aria-controls="adm-sidebar" onClick={() => setOpen(true)}><Menu size={20}/></button>
      <span className="adm-brand-mini">{tenantName}</span>
    </header>
    {open && <button type="button" className="adm-scrim" aria-label="Fechar menu" onClick={() => setOpen(false)}/>}
    <aside className="adm-sidebar" id="adm-sidebar" aria-label="Menu do painel">
      <div className="adm-sidebar-head">
        <Link href="/admin" className="adm-brand" aria-label="Início do painel"><span className="adm-logo">M</span><span className="adm-brand-text"><strong>MotorDeck</strong><small>{tenantName}</small></span></Link>
        <button type="button" className="adm-icon-btn adm-close" aria-label="Fechar menu" onClick={() => setOpen(false)}><X size={19}/></button>
      </div>
      <nav className="adm-nav">
        {sections.map(section => {
          const items = section.items.filter(allowed);
          if (!items.length) return null;
          return <div className="adm-nav-section" key={section.title}>
            <span className="adm-nav-title">{section.title}</span>
            {items.map(item => { const Icon = item.icon; return <Link key={item.href} href={item.href} className={active(item) ? 'is-active' : ''} aria-current={active(item) ? 'page' : undefined} title={collapsed ? item.label : undefined}><Icon size={19}/><span>{item.label}</span></Link>; })}
          </div>;
        })}
      </nav>
      <div className="adm-sidebar-foot">
        <a className="adm-nav-link" href={siteUrl} target="_blank" rel="noreferrer" title={collapsed ? 'Ver site' : undefined}><ExternalLink size={18}/><span>Ver site</span></a>
        <button type="button" className="adm-theme" onClick={toggleTheme} title={dark ? 'Tema claro' : 'Tema escuro'}>{dark ? <Sun size={18}/> : <Moon size={18}/>}<span>{dark ? 'Tema claro' : 'Tema escuro'}</span></button>
        <div className="adm-user">
          <span className="adm-avatar" aria-hidden="true">{initials}</span>
          <span className="adm-user-text"><strong>{user.name}</strong><small>{user.roleLabel}</small></span>
          <button type="button" className="adm-icon-btn" onClick={logout} aria-label="Sair" title="Sair"><LogOut size={17}/></button>
        </div>
        <button type="button" className="adm-collapse" onClick={toggle} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}>{collapsed ? <PanelLeftOpen size={18}/> : <><PanelLeftClose size={18}/><span>Recolher menu</span></>}</button>
      </div>
    </aside>
    <main className="adm-main" id="conteudo">{children}</main>
  </div>;
}
