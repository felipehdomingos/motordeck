'use client';

import { useEffect, useState } from 'react';
import { Mail, UserPlus, UserX } from 'lucide-react';
import InviteCard, { type InviteInfo } from '@/components/invite-card';

type Permission = 'vehicles:read' | 'vehicles:write' | 'vehicles:delete' | 'plate:lookup' | 'crm:read' | 'crm:write' | 'consortium:read' | 'consortium:write' | 'finance:read' | 'finance:write' | 'users:manage';
type User = { id: string; username: string; email: string; name: string; role: string; permissions: Permission[]; active: boolean; pending: boolean };
type Invite = InviteInfo & { sent: boolean };

const permissionOptions: { id: Permission; label: string; text: string }[] = [
  { id: 'vehicles:read', label: 'Ver veículos', text: 'Abrir a lista e os dados do estoque.' },
  { id: 'vehicles:write', label: 'Criar e editar veículos', text: 'Cadastrar novos carros e alterar anúncios.' },
  { id: 'vehicles:delete', label: 'Excluir veículos', text: 'Remover carros do catálogo.' },
  { id: 'plate:lookup', label: 'Consultar placa', text: 'Preencher o cadastro pela placa.' },
  { id: 'crm:read', label: 'Ver CRM', text: 'Abrir clientes e veículos de clientes.' },
  { id: 'crm:write', label: 'Editar CRM', text: 'Cadastrar e alterar clientes e seus veículos.' },
  { id: 'consortium:read', label: 'Ver consórcio', text: 'Abrir cotas e o painel de consórcio.' },
  { id: 'consortium:write', label: 'Editar consórcio', text: 'Cadastrar e alterar cotas e simulações.' },
  { id: 'finance:read', label: 'Ver financeiro', text: 'Abrir contas a pagar, a receber e comissões.' },
  { id: 'finance:write', label: 'Editar financeiro', text: 'Lançar, baixar e alterar contas e comissões.' },
  { id: 'users:manage', label: 'Gerenciar acessos', text: 'Convidar pessoas e desativar acessos.' },
];
const permissionLabel = Object.fromEntries(permissionOptions.map(option => [option.id, option.label])) as Record<Permission, string>;
const roles: { id: string; label: string; text: string; permissions: Permission[] }[] = [
  { id: 'admin', label: 'Administrador', text: 'Tudo, inclusive gerenciar acessos.', permissions: ['vehicles:read', 'vehicles:write', 'vehicles:delete', 'plate:lookup', 'crm:read', 'crm:write', 'consortium:read', 'consortium:write', 'finance:read', 'finance:write', 'users:manage'] },
  { id: 'editor', label: 'Editor', text: 'Cadastra e edita veículos.', permissions: ['vehicles:read', 'vehicles:write', 'plate:lookup', 'crm:read', 'crm:write', 'consortium:read', 'consortium:write'] },
  { id: 'viewer', label: 'Visualizador', text: 'Só consulta o estoque.', permissions: ['vehicles:read'] },
];
const roleName = (id: string) => ({ owner: 'Proprietário', admin: 'Administrador', editor: 'Editor', viewer: 'Visualizador' } as Record<string, string>)[id] ?? id;
const emptyForm = { name: '', email: '', role: 'editor', permissions: roles[1].permissions };

export default function UsersPanel() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [shown, setShown] = useState<InviteInfo | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() { const response = await fetch('/api/admin/users', { cache: 'no-store' }); if (response.ok) setUsers(await response.json()); }
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load().catch(() => setMessage('Não foi possível carregar os acessos.')); }, []);

  const toggle = (permission: Permission) => setForm(current => ({ ...current, permissions: current.permissions.includes(permission) ? current.permissions.filter(item => item !== permission) : [...current.permissions, permission] }));
  const chooseRole = (id: string) => setForm(current => ({ ...current, role: id, permissions: roles.find(role => role.id === id)?.permissions ?? current.permissions }));

  function report(invite: Invite | undefined, email: string) {
    if (invite?.sent) { setMessage(`Convite enviado para ${email}. A pessoa define a própria senha pelo link.`); setShown(null); }
    else { setMessage('O envio de e-mail não está configurado. Envie o link ou o código abaixo para a pessoa:'); setShown(invite ? { url: invite.url, code: invite.code, activateUrl: invite.activateUrl, startUrl: invite.startUrl } : null); }
  }
  async function create() {
    setBusy(true); setMessage(''); setShown(null);
    const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const data = await response.json().catch(() => null);
    if (!response.ok) setMessage(data?.message || 'Não foi possível criar o acesso.');
    else { report(data?.invite, form.email); setForm(emptyForm); await load(); }
    setBusy(false);
  }
  async function resend(user: User) {
    setBusy(true); setMessage(''); setShown(null);
    const response = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, { method: 'PATCH' });
    const data = await response.json().catch(() => null);
    if (!response.ok) setMessage(data?.message || 'Não foi possível reenviar o convite.'); else report(data?.invite, user.email);
    setBusy(false);
  }
  async function deactivate(user: User) {
    if (!confirm(`Desativar o acesso de ${user.name}?`)) return;
    await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, { method: 'DELETE' });
    await load();
  }

  return <div className="adm-split">
    <section className="adm-card">
      <div className="adm-card-head"><h2>Convidar pessoa</h2></div>
      <p className="adm-hint">A pessoa recebe um link, confirma o e-mail e define a própria senha. Você nunca vê nem digita a senha dela.</p>
      <div className="adm-stack">
        <label className="adm-field">Nome<input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/></label>
        <label className="adm-field">E-mail<input type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label>
        <fieldset className="adm-fieldset"><legend>Perfil</legend>
          <div className="adm-roles">{roles.map(role => <label key={role.id} className={`adm-role${form.role === role.id ? ' is-on' : ''}`}><input type="radio" name="role" checked={form.role === role.id} onChange={() => chooseRole(role.id)}/><strong>{role.label}</strong><span>{role.text}</span></label>)}</div>
        </fieldset>
        <fieldset className="adm-fieldset"><legend>Permissões</legend>
          <div className="adm-perms">{permissionOptions.map(option => <label key={option.id} className="adm-perm"><input type="checkbox" checked={form.permissions.includes(option.id)} onChange={() => toggle(option.id)}/><span><strong>{option.label}</strong><small>{option.text}</small></span></label>)}</div>
        </fieldset>
        <button className="adm-btn" type="button" disabled={busy || !form.name.trim() || !form.email.trim()} onClick={create}><UserPlus size={17}/> {busy ? 'Enviando...' : 'Convidar'}</button>
        {message && <p className="adm-note" role="status">{message}</p>}
        {shown && <InviteCard invite={shown} onError={setMessage}/>}
      </div>
    </section>
    <section className="adm-card">
      <div className="adm-card-head"><h2>Quem tem acesso</h2><span className="adm-muted">{users?.filter(user => user.active).length ?? 0} ativo(s)</span></div>
      {users === null && <p className="adm-muted">Carregando...</p>}
      <ul className="adm-ulist">{(users ?? []).map(user => <li key={user.id} className={user.active ? '' : 'is-off'}>
        <div className="adm-uhead">
          <div><strong>{user.name}</strong><span>{user.email}</span></div>
          <span className={`adm-badge ${!user.active ? 'adm-badge-vendido' : user.pending ? 'adm-badge-rascunho' : 'adm-badge-publicado'}`}>{!user.active ? 'Desativado' : user.pending ? 'Convite pendente' : roleName(user.role)}</span>
          {user.active && user.pending && <button type="button" className="adm-icon-btn" disabled={busy} onClick={() => resend(user)} title="Reenviar convite" aria-label={`Reenviar convite para ${user.name}`}><Mail size={17}/></button>}
          {user.active && user.role !== 'owner' && <button type="button" className="adm-icon-btn adm-danger" onClick={() => deactivate(user)} title="Desativar acesso" aria-label={`Desativar acesso de ${user.name}`}><UserX size={17}/></button>}
        </div>
        <div className="adm-chips">{user.role === 'owner' ? <span>Acesso total</span> : user.permissions.map(permission => <span key={permission}>{permissionLabel[permission]}</span>)}</div>
      </li>)}</ul>
    </section>
  </div>;
}
