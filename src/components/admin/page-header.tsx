import type { ReactNode } from 'react';
export default function PageHeader({ title, text, actions }: { title: string; text?: string; actions?: ReactNode }) {
  return <div className="adm-page-head"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{actions && <div className="adm-page-actions">{actions}</div>}</div>;
}
