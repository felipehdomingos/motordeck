'use client';

import { type FormEvent, useState } from 'react';
import { Camera, Car, Mail, MessageCircle, User } from 'lucide-react';
import Link from 'next/link';
import { whatsapp } from '@/lib/data';

function useWhatsAppForm(intro: string) {
  const [url, setUrl] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const lines = Array.from(data.entries()).filter(([key, value]) => key !== 'consentimento' && String(value).trim()).map(([key, value]) => `${key}: ${String(value).trim()}`);
    setUrl(whatsapp(`${intro}\n${lines.join('\n')}`));
  };
  return { url, submit, reset: () => setUrl('') };
}

const Consent = () => <label className="st-consent"><input name="consentimento" type="checkbox" required/> <span>Li a <Link href="/privacidade">política de privacidade</Link> e concordo em compartilhar estes dados para receber atendimento.</span></label>;
const Done = ({ url }: { url: string }) => <div className="st-done" role="status"><strong>Mensagem preparada.</strong><p>Nenhuma solicitação foi armazenada no site. Continue para revisar e enviar pelo WhatsApp.</p><a className="st-btn st-btn-green" href={url} target="_blank" rel="noreferrer"><MessageCircle size={15}/> Continuar no WhatsApp</a></div>;

export function SellForm() {
  const { url, submit, reset } = useWhatsAppForm('Olá, Bruno! Quero vender meu carro.');
  return <form onSubmit={submit} onChange={reset} className="st-form">
    <section className="st-card st-form-card"><h2><User size={17}/> Dados pessoais</h2><div className="st-fields st-cols-3">
      <label>Seu nome *<input name="Nome" autoComplete="name" maxLength={100} required/></label>
      <label>Seu e-mail<input name="E-mail" type="email" autoComplete="email" maxLength={120}/></label>
      <label>Seu telefone *<input name="Telefone" type="tel" autoComplete="tel" minLength={10} maxLength={20} pattern="[0-9()+ .-]{10,20}" required placeholder="(11) 99999-9999"/></label></div></section>
    <section className="st-card st-form-card"><h2><Car size={17}/> Dados do veículo</h2><div className="st-fields st-cols-3">
      <label>Veículo *<input name="Veículo" maxLength={120} required placeholder="Ex.: Chevrolet Onix LTZ 2020"/></label>
      <label>KM do veículo *<input name="Quilometragem" inputMode="numeric" maxLength={9} required placeholder="Ex.: 35000"/></label>
      <label>Valor desejado *<input name="Valor desejado" maxLength={40} required placeholder="Ex.: R$ 60.000"/></label>
      <label className="st-wide">Observação<textarea name="Observação" rows={4} maxLength={1500}/></label></div></section>
    <section className="st-card st-form-card"><h2><Camera size={17}/> Fotos do veículo</h2><p className="st-note">Depois de preparar a mensagem, envie as fotos do carro direto na conversa do WhatsApp: frente, traseira, laterais, interior e painel.</p></section>
    <Consent/>
    <div className="st-actions"><button className="st-btn st-btn-dark" type="submit">Enviar</button></div>
    {url && <Done url={url}/>}
  </form>;
}

export function ContactForm() {
  const { url, submit, reset } = useWhatsAppForm('Olá, Bruno! Vim pelo site e gostaria de conversar.');
  return <form onSubmit={submit} onChange={reset} className="st-form">
    <section className="st-card st-form-card"><h2><Mail size={17}/> Envie sua mensagem</h2><div className="st-fields st-cols-3">
      <label>Nome *<input name="Nome" autoComplete="name" maxLength={100} required/></label>
      <label>E-mail<input name="E-mail" type="email" autoComplete="email" maxLength={120}/></label>
      <label>Telefone *<input name="Telefone" type="tel" autoComplete="tel" minLength={10} maxLength={20} pattern="[0-9()+ .-]{10,20}" required placeholder="(11) 99999-9999"/></label>
      <label className="st-wide">Mensagem *<textarea name="Mensagem" rows={7} maxLength={1500} required/></label></div></section>
    <Consent/>
    <div className="st-actions"><button className="st-btn st-btn-dark" type="submit"><Mail size={15}/> Enviar mensagem</button></div>
    {url && <Done url={url}/>}
  </form>;
}
