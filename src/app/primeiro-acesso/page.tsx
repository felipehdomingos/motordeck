'use client';

import { type FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, KeyRound } from 'lucide-react';
import PasswordInput from '@/components/password-input';

export default function FirstAccessPage() {
  const [identity, setIdentity] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(current => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function post(url: string, body: unknown) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Não foi possível concluir.');
    return data;
  }

  async function requestCode() {
    if (identity.trim().length < 3) { setMessage('Informe o e-mail ou usuário do seu acesso.'); return; }
    setMessage(''); setNotice(''); setBusy(true);
    try {
      const data = await post('/api/auth/request-code', { identity });
      setWait(data?.cooldown ?? 60);
      setNotice('Se este acesso existir, enviamos um código de 8 dígitos para o e-mail cadastrado. Ele vale por 15 minutos.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível enviar o código.'); }
    setBusy(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage('');
    if (code.replace(/\D/g, '').length !== 8) { setMessage('O código tem 8 dígitos.'); return; }
    if (password !== confirmation) { setMessage('As senhas não conferem.'); return; }
    setBusy(true);
    try { await post('/api/auth/activate', { identity, code, password }); setDone(true); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível concluir.'); }
    setBusy(false);
  }

  return <main className="login-page"><div className="login-card">
    <div className="login-icon"><KeyRound size={24}/></div>
    <span className="eyebrow">MOTORDECK / PRIMEIRO ACESSO</span>
    <h1>Entrar com código</h1>
    {done ? <>
      <p>Senha definida. Você já pode entrar no painel.</p>
      <Link className="button login-reset-link" href="/login">Ir para o login <ArrowRight size={17}/></Link>
    </> : <>
      <p>Informe seu e-mail ou usuário, peça o código e digite os 8 dígitos recebidos. Você pode pedir um novo a cada 60 segundos.</p>
      <form onSubmit={submit} className="login-form">
        <label>E-mail ou usuário<input autoComplete="username" value={identity} onChange={event => setIdentity(event.target.value)} required /></label>
        <button className="button" type="button" disabled={busy || wait > 0} onClick={requestCode}>{wait > 0 ? `Pedir novo código em ${wait}s` : 'Enviar código'}</button>
        {notice && <p className="login-notice" role="status">{notice}</p>}
        <label>Código de 8 dígitos<input inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="0000 0000" value={code} onChange={event => setCode(event.target.value)} required /></label>
        <label>Nova senha<PasswordInput autoComplete="new-password" minLength={8} value={password} onChange={event => setPassword(event.target.value)} required /></label>
        <label>Repetir senha<PasswordInput autoComplete="new-password" minLength={8} value={confirmation} onChange={event => setConfirmation(event.target.value)} required /></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : 'Definir senha'} <ArrowRight size={17}/></button>
      </form>
      {message && <p className="login-error" role="alert">{message}</p>}
      <Link className="text-link login-back" href="/login">Voltar para o login</Link>
    </>}
  </div></main>;
}
