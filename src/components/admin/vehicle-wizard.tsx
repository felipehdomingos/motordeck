'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Camera, Check, FileImage, Save, Search, Trash2, WandSparkles } from 'lucide-react';
import type { LocalVehicle } from '@/lib/local-vehicles';
import { money } from '@/lib/data';
import type { CrmClient } from '@/lib/crm';
import { formatPhone, vehicleKinds } from '@/lib/crm-format';
import { normalizePlate, pickFipeVersion, type PlateLookup } from '@/lib/plate-lookup';
import { blank, loadOCR, numeric, parseConsultationText, prepareImage, saveRecord, validate, vehiclesRequest, type VehicleFields } from './vehicle-utils';

// Cadastro de veículo em etapas: uma pergunta por vez, com revisão antes de publicar.
const steps = [
  { id: 'placa', label: 'Placa', title: 'Comece pela placa', text: 'Consulte a placa para preencher os dados do carro automaticamente. Se preferir, pule e digite tudo depois.' },
  { id: 'veiculo', label: 'Veículo', title: 'Confira os dados do veículo', text: 'Corrija o que estiver diferente do carro real.' },
  { id: 'anuncio', label: 'Anúncio', title: 'Preço e detalhes do anúncio', text: 'O que o cliente vai ver: preço, quilometragem e diferenciais.' },
  { id: 'fotos', label: 'Fotos', title: 'Fotos do carro', text: 'A primeira foto é a capa do anúncio. Use boas fotos, com o carro limpo e bem iluminado.' },
  { id: 'revisao', label: 'Revisar', title: 'Revise e publique', text: 'Confira o resumo. Você pode publicar agora ou salvar como rascunho.' },
] as const;

const toForm = (v: LocalVehicle): VehicleFields => ({ plate: v.plate, brand: v.brand, model: v.model, version: v.version, manufactureYear: String(v.manufactureYear || ''), modelYear: String(v.year || ''), transmission: v.transmission, fuel: v.fuel, fipe: String(v.fipe || ''), fipeCode: v.fipeCode || '', fipeReference: v.fipeReference || '', mileage: String(v.mileage || ''), price: String(v.price || ''), color: v.color, type: v.type, notes: v.notes, images: v.images, status: v.status, ownerId: v.ownerId ?? '', kind: v.kind || 'owned', ownerPrice: v.ownerPrice == null ? '' : String(v.ownerPrice), minimumPrice: v.minimumPrice == null ? '' : String(v.minimumPrice) });

export default function VehicleWizard({ slug, plateLookupEnabled, crmEnabled = false, initialOwnerId = '', requireClient = false }: { slug?: string; plateLookupEnabled: boolean; crmEnabled?: boolean; initialOwnerId?: string; requireClient?: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<VehicleFields>(() => ({ ...blank, ownerId: initialOwnerId }));
  const [original, setOriginal] = useState<LocalVehicle | null>(null);
  const [loading, setLoading] = useState(Boolean(slug));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [plateLookup, setPlateLookup] = useState<PlateLookup | null>(null);
  const [plateMessage, setPlateMessage] = useState('');
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrPreview, setOcrPreview] = useState('');
  const [raw, setRaw] = useState('');
  const [owners, setOwners] = useState<CrmClient[]>([]);
  // Veículo novo começa pelo cliente (ou por "estoque próprio"). Editar um veículo existente não passa por aqui.
  const [ownerChosen, setOwnerChosen] = useState(Boolean(slug) || !requireClient || Boolean(initialOwnerId));
  const [pickedOwner, setPickedOwner] = useState('');
  const [ownersLoaded, setOwnersLoaded] = useState(false);
  const newSlug = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    vehiclesRequest<LocalVehicle[]>()
      .then(records => {
        if (!active) return;
        const found = records.find(record => record.slug === slug);
        if (!found) { setMessage('Veículo não encontrado.'); return; }
        setOriginal(found); setForm(toForm(found)); setStep(1);
      })
      .catch(error => { if (active) setMessage(error instanceof Error ? error.message : 'Não foi possível carregar o veículo.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => { heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (!crmEnabled) return;
    fetch('/api/admin/crm/clients').then(response => response.ok ? response.json() : []).then(setOwners).catch(() => setOwners([])).finally(() => setOwnersLoaded(true));
  }, [crmEnabled]);

  const patch = (key: keyof VehicleFields, value: VehicleFields[keyof VehicleFields]) => setForm(current => ({ ...current, [key]: value }));
  const go = (index: number) => { setMessage(''); setStep(index); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  function changePlate(value: string) {
    const normalized = normalizePlate(value).replace(/[^A-Z0-9]/g, '').slice(0, 7);
    patch('plate', /^[A-Z]{3}[0-9]{4}$/.test(normalized) ? normalized.replace(/^(.{3})/, '$1-') : normalized);
    setPlateLookup(null); setPlateMessage('');
  }

  async function lookupPlate() {
    if (busy) return;
    setBusy(true); setPlateLookup(null); setPlateMessage('Consultando a placa...');
    try {
      const response = await fetch('/api/admin/plate-lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plate: form.plate }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.message || 'Não foi possível consultar a placa.');
      const { versions, fipe, fipeCode, fipeText, ...vehicle } = data as PlateLookup;
      const picked = fipe === null ? pickFipeVersion(versions, `${vehicle.model} ${vehicle.version}`) : null;
      const fipeValue = picked ? picked.value : fipe;
      const fipeLabel = picked ? picked.valueText : fipeText;
      setForm(current => ({
        ...current, ...vehicle,
        version: picked?.label ?? vehicle.version,
        fipe: fipeValue === null ? '' : String(fipeValue ?? '').replace('.', ','),
        fipeCode: picked ? picked.code : fipe === null ? '' : fipeCode,
      }));
      setPlateLookup(data);
      setPlateMessage(fipeValue === null ? 'Dados encontrados. A FIPE não foi localizada.' : `Dados encontrados. FIPE${data.fipeReference ? ' de ' + data.fipeReference : ''}: ${fipeLabel || money(fipeValue)}.`);
    } catch (error) {
      setPlateMessage(error instanceof Error ? error.message : 'Não foi possível consultar a placa.');
    } finally { setBusy(false); }
  }

  function extracted(text: string) {
    setPlateLookup(null); setPlateMessage(''); setRaw(text);
    const data = parseConsultationText(text);
    setForm(current => ({ ...current, ...Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined && value !== '')) }));
    setPlateMessage('Campos encontrados foram preenchidos. Confira na próxima etapa.');
  }

  async function runOCR() {
    if (!ocrFile) return;
    setBusy(true); setPlateMessage('Lendo a captura...');
    try {
      await loadOCR();
      const result = await window.Tesseract!.recognize(ocrFile, 'por+eng');
      if (!result.data.text.trim()) setPlateMessage('Não encontrei texto legível. Use o campo de texto abaixo.'); else extracted(result.data.text);
    } catch (error) { setPlateMessage(error instanceof Error ? error.message : 'Não foi possível ler a imagem.'); }
    finally { setBusy(false); }
  }

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files || [])];
    if (!files.length) return;
    setBusy(true);
    try {
      const result = await Promise.all(files.map(prepareImage));
      patch('images', [...form.images, ...result].slice(0, 12));
      setMessage(`${result.length} foto(s) adicionada(s).`);
    } catch { setMessage('Erro ao processar as fotos. Tente arquivos JPG ou PNG menores.'); }
    finally { setBusy(false); event.target.value = ''; }
  }

  async function persist(draft: boolean) {
    if (!form.brand.trim() || !form.model.trim()) { setMessage('Informe pelo menos a marca e o modelo.'); go(1); return; }
    if (!draft && !validate(form)) { setMessage('Para publicar, falta preencher o que está marcado na revisão.'); return; }
    const id = original?.slug || slug || (newSlug.current ??= 'local-' + crypto.randomUUID());
    const record: LocalVehicle = { slug: id, local: true, plate: form.plate, brand: form.brand, model: form.model, version: form.version || form.model, year: Number(form.modelYear) || Number(form.manufactureYear) || 0, manufactureYear: Number(form.manufactureYear) || 0, mileage: numeric(form.mileage), price: numeric(form.price), transmission: form.transmission || 'Sob consulta', fuel: form.fuel || 'Sob consulta', type: form.type, status: form.status, featured: false, images: form.images, notes: form.notes, color: form.color || 'Sob consulta', fipe: numeric(form.fipe), fipeCode: form.fipeCode, fipeReference: form.fipeReference, ownerId: form.ownerId || null, kind: form.kind || 'owned', ownerPrice: numeric(form.ownerPrice) || null, minimumPrice: numeric(form.minimumPrice) || null, draft, createdAt: original?.createdAt || new Date().toISOString() };
    setBusy(true); setMessage('');
    try {
      await saveRecord(record);
      router.push(`/admin/veiculos?salvo=${draft ? 'rascunho' : 'publicado'}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o veículo.');
      setBusy(false);
    }
  }

  const missing = [
    !form.brand.trim() && 'Marca', !form.model.trim() && 'Modelo', !(Number(form.modelYear) >= 1900) && 'Ano do modelo',
    !(numeric(form.price) > 0) && 'Preço anunciado', !form.images.length && 'Pelo menos uma foto',
  ].filter(Boolean) as string[];

  function next() {
    if (step === 1 && (!form.brand.trim() || !form.model.trim())) { setMessage('Informe a marca e o modelo para continuar.'); return; }
    go(Math.min(step + 1, steps.length - 1));
  }

  if (loading) return <p className="adm-muted">Carregando veículo...</p>;
  if (slug && !original) return <div className="adm-card"><p role="alert">{message || 'Veículo não encontrado.'}</p><Link className="adm-btn" href="/admin/veiculos">Voltar para a lista</Link></div>;

  const current = steps[step];
  if (!ownerChosen) return <section className="adm-card adm-owner-gate" aria-labelledby="owner-gate-title">
    <h2 id="owner-gate-title">De quem é este veículo?</h2>
    <p className="adm-muted">Todo veículo novo fica ligado a um cliente. Escolha o cliente para continuar.</p>
    {!(ownersLoaded || !crmEnabled) ? <p className="adm-muted">Carregando clientes...</p> : !crmEnabled ? <>
      <p className="adm-note" role="status">Seu usuário não tem acesso ao cadastro de clientes. Peça ao administrador para liberar &quot;Ver CRM&quot; no seu acesso.</p>
      <button type="button" className="adm-link-btn" onClick={() => { patch('kind', 'owned'); setOwnerChosen(true); }}>É um veículo do estoque próprio, sem cliente</button>
    </> : <>
      <label className="adm-field">Cliente<select value={pickedOwner} onChange={event => setPickedOwner(event.target.value)}><option value="">Escolha um cliente...</option>{owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</select></label>
      <div className="adm-owner-gate-actions">
        <button type="button" className="adm-btn" disabled={!pickedOwner} onClick={() => { patch('ownerId', pickedOwner); setOwnerChosen(true); }}>Continuar</button>
        <Link className="adm-btn adm-btn-ghost" href="/admin/clientes">Cliente não cadastrado? Comece pelo cadastro de clientes</Link>
      </div>
      <button type="button" className="adm-link-btn" onClick={() => { patch('kind', 'owned'); setOwnerChosen(true); }}>É um veículo do estoque próprio, sem cliente</button>
    </>}
  </section>;
  return <div className="adm-wizard">
    <ol className="adm-stepper" aria-label="Etapas do cadastro">
      {steps.map((item, index) => <li key={item.id} className={index === step ? 'is-current' : index < step ? 'is-done' : ''} aria-current={index === step ? 'step' : undefined}>
        <button type="button" disabled={busy || (index > step && index > 1 && !form.brand.trim())} onClick={() => go(index)}>
          <span>{index < step ? <Check size={14}/> : index + 1}</span><em>{item.label}</em>
        </button>
      </li>)}
    </ol>

    <div className="adm-card adm-step-card">
      <header className="adm-step-head">
        <span className="adm-kicker">Etapa {step + 1} de {steps.length}</span>
        <h2 ref={heading} tabIndex={-1}>{current.title}</h2>
        <p>{current.text}</p>
      </header>

      {step === 0 && <div className="adm-step-body">
        <label className="adm-field">Placa do veículo<input value={form.plate} maxLength={10} disabled={busy} onChange={event => changePlate(event.target.value)} placeholder="ABC-1D23" autoComplete="off"/></label>
        <div className="adm-row">
          <button type="button" className="adm-btn" disabled={busy || !plateLookupEnabled || !form.plate.trim()} onClick={lookupPlate}><Search size={17}/> {busy ? 'Consultando...' : 'Consultar placa'}</button>
        </div>
        {!plateLookupEnabled && <p className="adm-hint">A consulta de placa não está habilitada para o seu acesso. Você pode seguir e digitar os dados.</p>}
        {plateMessage && <p className="adm-note" role="status">{plateMessage}</p>}
        <details className="adm-details"><summary>Importar de uma captura ou texto da consulta</summary>
          <div className="adm-upload"><FileImage size={26}/><label className="adm-upload-btn">Escolher captura<input type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (!file) return; setOcrFile(file); setOcrPreview(URL.createObjectURL(file)); setPlateMessage('Captura carregada. Clique em “Ler captura”.'); }}/></label><span>JPG, PNG ou imagem do celular</span></div>
          {ocrPreview && <img className="adm-shot" src={ocrPreview} alt="Captura da consulta selecionada"/>}
          <div className="adm-row"><button type="button" className="adm-btn" disabled={!ocrFile || busy} onClick={runOCR}><WandSparkles size={17}/> Ler captura</button></div>
          <label className="adm-field">Ou cole o texto da consulta<textarea rows={3} value={raw} onChange={event => setRaw(event.target.value)} placeholder="Cole aqui as informações da consulta"/></label>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => extracted(raw)} disabled={busy || !raw.trim()}>Preencher com o texto</button>
        </details>
      </div>}

      {step === 1 && <div className="adm-step-body adm-grid">
        <label className="adm-field">Marca<input value={form.brand} onChange={event => patch('brand', event.target.value)}/></label>
        <label className="adm-field">Modelo<input value={form.model} onChange={event => patch('model', event.target.value)}/></label>
        <label className="adm-field adm-full">Versão<input value={form.version} onChange={event => patch('version', event.target.value)}/></label>
        <label className="adm-field">Ano de fabricação<input type="number" inputMode="numeric" value={form.manufactureYear} onChange={event => patch('manufactureYear', event.target.value)}/></label>
        <label className="adm-field">Ano do modelo<input type="number" inputMode="numeric" value={form.modelYear} onChange={event => patch('modelYear', event.target.value)}/></label>
        <label className="adm-field">Câmbio<select value={form.transmission} onChange={event => patch('transmission', event.target.value)}><option value="">Selecionar</option><option>Automático CVT</option><option>Automático</option><option>Manual</option><option>Automatizado</option></select></label>
        <label className="adm-field">Combustível<select value={form.fuel} onChange={event => patch('fuel', event.target.value)}><option value="">Selecionar</option><option>Flex</option><option>Gasolina</option><option>Diesel</option><option>Elétrico</option><option>Híbrido</option>{form.fuel && !['Flex', 'Gasolina', 'Diesel', 'Elétrico', 'Híbrido'].includes(form.fuel) && <option>{form.fuel}</option>}</select></label>
        <label className="adm-field">FIPE, só como referência (R$)<input inputMode="decimal" value={form.fipe} onChange={event => patch('fipe', event.target.value)}/></label>
        <label className="adm-field">Código FIPE<input value={form.fipeCode} onChange={event => patch('fipeCode', event.target.value)}/></label>
        <label className="adm-field adm-full">Referência FIPE<input value={form.fipeReference} onChange={event => patch('fipeReference', event.target.value)}/></label>
      </div>}

      {step === 2 && <div className="adm-step-body adm-grid">
        <label className="adm-field">Preço anunciado (R$)<input inputMode="decimal" value={form.price} onChange={event => patch('price', event.target.value)} placeholder="Ex.: 89900"/></label>
        <label className="adm-field">Quilometragem<input inputMode="numeric" value={form.mileage} onChange={event => patch('mileage', event.target.value)} placeholder="Ex.: 45000"/></label>
        <label className="adm-field">Cor<input value={form.color} onChange={event => patch('color', event.target.value)}/></label>
        <label className="adm-field">Tipo<input value={form.type} onChange={event => patch('type', event.target.value)} placeholder="SUV, sedan, hatch..."/></label>
        <label className="adm-field adm-full">Situação<select value={form.status} onChange={event => patch('status', event.target.value)}><option>Disponível</option><option>Reservado</option><option>Vendido</option></select></label>
        {crmEnabled && <fieldset className="adm-fieldset adm-full adm-internal">
          <legend>Cliente e negociação <span className="adm-badge">Uso interno · não aparece no site</span></legend>
          <div className="adm-grid">
            <label className="adm-field adm-full">Proprietário (cliente do CRM)<select value={form.ownerId} onChange={event => patch('ownerId', event.target.value)}><option value="">Sem proprietário vinculado</option>{owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name} · {formatPhone(owner.phone)}</option>)}</select></label>
            <label className="adm-field">Tipo<select value={form.kind} onChange={event => patch('kind', event.target.value)}>{Object.entries(vehicleKinds).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
            <label className="adm-field">Valor combinado com o proprietário (R$)<input inputMode="decimal" value={form.ownerPrice} onChange={event => patch('ownerPrice', event.target.value)}/></label>
            <label className="adm-field">Valor mínimo autorizado (R$)<input inputMode="decimal" value={form.minimumPrice} onChange={event => patch('minimumPrice', event.target.value)}/></label>
          </div>
        </fieldset>}
        <label className="adm-field adm-full">Histórico, laudo, revisões e diferenciais<textarea rows={5} value={form.notes} onChange={event => patch('notes', event.target.value)} placeholder="Ex.: único dono, manual, chave reserva, laudo aprovado..."/></label>
      </div>}

      {step === 3 && <div className="adm-step-body">
        <div className="adm-upload"><Camera size={26}/><label className="adm-upload-btn">Adicionar fotos<input type="file" accept="image/*" multiple onChange={addPhotos}/></label><span>Até 12 imagens. {form.images.length}/12 adicionadas.</span></div>
        {form.images.length > 0 && <div className="adm-photos">{form.images.map((src, index) => <figure key={index}>
          <img src={src} alt={`Foto ${index + 1}`}/>
          {index === 0 && <figcaption>Capa</figcaption>}
          <button type="button" className="adm-photo-del" title="Remover foto" onClick={() => patch('images', form.images.filter((_, other) => other !== index))}><Trash2 size={15}/></button>
          {index !== 0 && <button type="button" className="adm-photo-cover" onClick={() => patch('images', [src, ...form.images.filter((_, other) => other !== index)])}>Usar como capa</button>}
        </figure>)}</div>}
      </div>}

      {step === 4 && <div className="adm-step-body">
        <div className="adm-review">
          {form.images[0] ? <img src={form.images[0]} alt="Capa do anúncio"/> : <div className="adm-review-empty"><Camera size={28}/><span>Sem foto</span></div>}
          <div>
            <strong>{form.brand || 'Marca'} {form.model || 'Modelo'}</strong>
            <span>{form.version || 'Versão não informada'}</span>
            <span>{form.manufactureYear || '—'}/{form.modelYear || '—'} · {form.transmission || 'Câmbio a definir'} · {form.fuel || 'Combustível a definir'}</span>
            <span>{numeric(form.mileage) ? `${numeric(form.mileage).toLocaleString('pt-BR')} km` : 'Km não informado'} · {form.color || 'Cor não informada'}</span>
            <b>{numeric(form.price) > 0 ? money(numeric(form.price)) : 'Preço não informado'}</b>
            <span>{form.images.length} foto(s) · {form.status}{form.ownerId && owners.find(owner => owner.id === form.ownerId) ? ` · Proprietário: ${owners.find(owner => owner.id === form.ownerId)?.name}` : ''}</span>
          </div>
        </div>
        {missing.length > 0
          ? <div className="adm-note adm-note-warn" role="status"><strong>Para publicar, ainda falta:</strong><ul>{missing.map(item => <li key={item}>{item}</li>)}</ul><p>Você pode salvar como rascunho e completar depois.</p></div>
          : <p className="adm-note" role="status">Tudo certo para publicar.</p>}
      </div>}

      {message && <p className="adm-note adm-note-warn" role="alert">{message}</p>}

      <footer className="adm-step-actions">
        <div>
          {step > 0 && !(slug && step === 1) && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => go(step - 1)}><ArrowLeft size={17}/> Voltar</button>}
          {step === 0 && <Link className="adm-btn adm-btn-ghost" href="/admin/veiculos">Cancelar</Link>}
        </div>
        <div>
          {step >= 1 && step < steps.length - 1 && <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => persist(true)}><Save size={17}/> Salvar rascunho</button>}
          {step === 0 && <button type="button" className="adm-btn adm-btn-ghost" onClick={() => go(1)}>Pular, digitar manualmente</button>}
          {step < steps.length - 1 && <button type="button" className="adm-btn" disabled={busy} onClick={next}>{step === 0 ? 'Continuar' : 'Próxima etapa'} <ArrowRight size={17}/></button>}
          {step === steps.length - 1 && <>
            <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => persist(true)}><Save size={17}/> Salvar rascunho</button>
            <button type="button" className="adm-btn" disabled={busy || missing.length > 0} onClick={() => persist(false)}><Check size={17}/> {busy ? 'Salvando...' : 'Publicar no catálogo'}</button>
          </>}
        </div>
      </footer>
    </div>
  </div>;
}
