'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Gaveta lateral do CRM: <dialog> modal, fecha com Esc, clique no fundo ou no X.
export default function Drawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return <dialog ref={ref} className="adm-drawer" aria-label={title} onClose={onClose} onClick={event => { if (event.target === ref.current) onClose(); }}>
    <div className="adm-drawer-head"><h2>{title}</h2><button type="button" className="adm-icon-btn" aria-label="Fechar" onClick={onClose}><X size={19}/></button></div>
    <div className="adm-drawer-body">{open && children}</div>
  </dialog>;
}
