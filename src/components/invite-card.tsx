'use client';

import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';

export type InviteInfo = { url?: string; code?: string; activateUrl?: string; startUrl?: string };

// Cartão do convite: link + código de 8 dígitos, copiar e envio direto pelo WhatsApp do cliente.
export default function InviteCard({ invite, onError }: { invite: InviteInfo; onError?: (message: string) => void }) {
  const [copied, setCopied] = useState('');
  const [phone, setPhone] = useState('');
  const link = invite.url ?? '';
  const code = invite.code ?? '';
  const spaced = code ? `${code.slice(0, 4)} ${code.slice(4)}` : '';
  const message = [
    'Olá! Seu acesso ao painel foi criado.',
    (invite.startUrl ?? link) && `Acesse este link e siga os passos para definir sua senha: ${invite.startUrl ?? link}`,
    code && `Se pedirem o código de acesso, use: ${spaced}`,
  ].filter(Boolean).join('\n\n');
  const digits = phone.replace(/\D/g, '');
  const number = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;

  async function copy(kind: string, value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(kind); setTimeout(() => setCopied(''), 2000); }
    catch { onError?.('Não foi possível copiar. Selecione o texto e copie manualmente.'); }
  }
  const icon = (kind: string) => copied === kind ? <Check size={15}/> : <Copy size={15}/>;

  return <div className="invite-card">
    {code && <div><small>Código de acesso</small><div className="invite-code" aria-label={`Código ${code.split('').join(' ')}`}>{spaced}</div></div>}
    {link && <code title={link}>{link.replace(/\?token=.*/, '?token=••••••••')}</code>}
    <div className="invite-actions">
      {link && <button type="button" onClick={() => copy('link', link)}>{icon('link')} {copied === 'link' ? 'Copiado' : 'Copiar link'}</button>}
      {code && <button type="button" onClick={() => copy('code', code)}>{icon('code')} {copied === 'code' ? 'Copiado' : 'Copiar código'}</button>}
      <a href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> Enviar pelo WhatsApp</a>
    </div>
    <label className="invite-phone">WhatsApp do cliente (com DDD)<input type="tel" inputMode="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="(11) 91234-5678" autoComplete="off"/></label>
    <small>O link e o código valem juntos: usar um encerra o outro, e gerar um novo apaga os anteriores. O link vale 72 horas; o cliente também pode pedir um código novo a cada 60 segundos.</small>
  </div>;
}
