'use client';

import { type ChangeEvent, useState } from 'react';
import { Upload } from 'lucide-react';
import type { ImportResult } from '@/lib/import';

const sample = 'Nome;Telefone;E-mail;Cidade;UF;CEP;Origem\nMaria Souza;11988887777;maria@email.com;São Paulo;SP;01001000;Indicação\n';

export default function ImportClients() {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name); setResult(null); setMessage('');
    setCsv(await file.text());
  }
  async function send() {
    if (!csv || busy) return;
    setBusy(true); setMessage(''); setResult(null);
    try {
      const response = await fetch('/api/admin/crm/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Não foi possível importar.');
      setResult(data);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível importar.'); }
    finally { setBusy(false); }
  }
  return <section className="adm-card adm-pad">
    <p>Envie um arquivo CSV com as colunas <strong>Nome</strong> e <strong>Telefone</strong> (obrigatórias). Também aceita E-mail, Cidade, UF, CEP, Rua, Número, Bairro, Origem e Observações. Telefones que já existem são ignorados.</p>
    <p><a className="adm-link" href={`data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${sample}`)}`} download="modelo-clientes.csv">Baixar modelo de planilha</a></p>
    <label className="adm-field">Arquivo CSV<input type="file" accept=".csv,text/csv" onChange={pick}/></label>
    {fileName && <p className="adm-muted">{fileName}</p>}
    <div className="adm-drawer-actions"><button type="button" className="adm-btn" disabled={!csv || busy} onClick={send}><Upload size={16}/> {busy ? 'Importando...' : 'Importar clientes'}</button></div>
    {message && <p className="adm-note adm-note-warn" role="alert">{message}</p>}
    {result && <div className="adm-note" role="status">
      <p><strong>{result.created}</strong> de {result.total} clientes importados{result.skipped > 0 ? `, ${result.skipped} já existiam` : ''}{result.errors.length > 0 ? `, ${result.errors.length} com erro` : ''}.</p>
      {result.errors.length > 0 && <ul>{result.errors.slice(0, 20).map(item => <li key={item.line}>Linha {item.line}: {item.message}</li>)}</ul>}
    </div>}
  </section>;
}
