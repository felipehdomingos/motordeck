'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, KeyRound } from 'lucide-react';
import PasswordInput from '@/components/password-input';

// Uma tela só: o conteúdo troca a cada passo (identificar ou confirmar o e-mail, código, nova senha).
type Step = 'loading' | 'identify' | 'confirm' | 'code' | 'password' | 'done';

async function post(url: string, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || 'Não foi possível concluir.');
  return data;
}

export default function FirstAccessPage() {
  const [step, setStep] = useState<Step>('loading');
  const [invite, setInvite] = useState('');
  const [contact, setContact] = useState<{ email: string; name: string; canEmail: boolean } | null>(null);
  const [identity, setIdentity] = useState('');
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Convite no endereço (?convite=...): mostra o e-mail mascarado para a pessoa confirmar.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('convite') || '';
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!token) { setStep('identify'); return; }
    setInvite(token);
    post('/api/auth/invite-info', { token })
      .then(data => { setContact(data); setStep('confirm'); })
      .catch(error => { setMessage(error instanceof Error ? error.message : 'Link inválido ou expirado.'); setInvite(''); setStep('identify'); });
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(current => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => { if (step !== 'loading') heading.current?.focus(); }, [step]);

  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await action(); } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível concluir.'); }
    setBusy(false);
  }
  const target = () => (invite ? { token: invite } : { identity });

  const sendCode = (next: Step | null) => run(async () => {
    if (!invite && identity.trim().length < 3) throw new Error('Informe o e-mail ou usuário do seu acesso.');
    const data = await post('/api/auth/request-code', target());
    setWait(data?.cooldown ?? 60);
    setNotice(invite ? `Enviamos um código de 8 dígitos para ${contact?.email}. Ele vale por 15 minutos.` : 'Se este acesso existir, enviamos um código de 8 dígitos para o e-mail cadastrado. Ele vale por 15 minutos.');
    if (next) setStep(next);
  });

  const verify = (event: FormEvent) => { event.preventDefault(); run(async () => {
    if (code.replace(/\D/g, '').length !== 8) throw new Error('O código tem 8 dígitos.');
    const data = await post('/api/auth/verify-code', { ...target(), code });
    setTicket(data.ticket); setNotice(''); setStep('password');
  }); };

  const save = (event: FormEvent) => { event.preventDefault(); run(async () => {
    if (password.length < 8) throw new Error('Use uma senha com pelo menos 8 caracteres.');
    if (password !== confirmation) throw new Error('As senhas não conferem.');
    await post('/api/auth/reset-password', { token: ticket, password });
    setStep('done');
  }); };

  const resend = <button className="text-link" type="button" disabled={busy || wait > 0} onClick={() => sendCode(null)}>{wait > 0 ? `Pedir novo código em ${wait}s` : 'Enviar outro código'}</button>;

  return <main className="login-page"><div className="login-card">
    <div className="login-icon"><KeyRound size={24}/></div>
    <span className="eyebrow">MOTORDECK / PRIMEIRO ACESSO</span>
    {step === 'loading' && <><h1 ref={heading} tabIndex={-1}>Aguarde...</h1></>}

    {step === 'identify' && <>
      <h1 ref={heading} tabIndex={-1}>Entrar com código</h1>
      <p>Informe o e-mail ou usuário do seu acesso. Enviaremos um código de 8 dígitos para o e-mail cadastrado.</p>
      <form className="login-form" onSubmit={event => { event.preventDefault(); sendCode('code'); }}>
        <label>E-mail ou usuário<input autoComplete="username" value={identity} onChange={event => setIdentity(event.target.value)} required /></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : 'Enviar código'} <ArrowRight size={17}/></button>
      </form>
      <button className="text-link login-back" type="button" onClick={() => { setMessage(''); setStep('code'); }}>Já tenho um código</button>
    </>}

    {step === 'confirm' && contact && <>
      <h1 ref={heading} tabIndex={-1}>Olá, {contact.name}</h1>
      {contact.canEmail ? <>
        <p>Para sua segurança, vamos enviar um código de 8 dígitos para o e-mail cadastrado:</p>
        <p className="masked-email">{contact.email}</p>
        <button className="button" type="button" disabled={busy} onClick={() => sendCode('code')}>{busy ? 'Aguarde...' : 'Confirmar e enviar código'} <ArrowRight size={17}/></button>
      </> : <>
        <p>O envio por e-mail ainda não está ativo. Use o código de acesso que você recebeu junto com este link.</p>
        <button className="button" type="button" onClick={() => setStep('code')}>Tenho o código <ArrowRight size={17}/></button>
      </>}
      {contact.canEmail && <button className="text-link login-back" type="button" onClick={() => { setMessage(''); setStep('code'); }}>Já tenho um código</button>}
      <a className="text-link login-back" href={`/redefinir-senha?token=${encodeURIComponent(invite)}`}>Prefiro definir a senha agora, sem código</a>
    </>}

    {step === 'code' && <>
      <h1 ref={heading} tabIndex={-1}>Digite o código</h1>
      <p>Digite os 8 dígitos do código de acesso.</p>
      {notice && <p className="login-notice" role="status">{notice}</p>}
      <form className="login-form" onSubmit={verify}>
        {!invite && <label>E-mail ou usuário<input autoComplete="username" value={identity} onChange={event => setIdentity(event.target.value)} required /></label>}
        <label>Código de 8 dígitos<input inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="0000 0000" value={code} onChange={event => setCode(event.target.value)} required /></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : 'Continuar'} <ArrowRight size={17}/></button>
      </form>
      {resend}
    </>}

    {step === 'password' && <>
      <h1 ref={heading} tabIndex={-1}>Crie sua senha</h1>
      <p>Código confirmado. Escolha uma senha com pelo menos 8 caracteres.</p>
      <form className="login-form" onSubmit={save}>
        <label>Nova senha<PasswordInput autoComplete="new-password" minLength={8} value={password} onChange={event => setPassword(event.target.value)} required /></label>
        <label>Repetir senha<PasswordInput autoComplete="new-password" minLength={8} value={confirmation} onChange={event => setConfirmation(event.target.value)} required /></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : 'Salvar senha'} <ArrowRight size={17}/></button>
      </form>
    </>}

    {step === 'done' && <>
      <h1 ref={heading} tabIndex={-1}>Senha definida</h1>
      <p>Pronto! Você já pode entrar no painel.</p>
      <Link className="button login-reset-link" href="/login">Ir para o login <ArrowRight size={17}/></Link>
    </>}

    {message && <p className="login-error" role="alert">{message}</p>}
    {step !== 'done' && <Link className="text-link login-back" href="/login">Voltar para o login</Link>}
  </div></main>;
}
