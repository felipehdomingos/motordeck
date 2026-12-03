'use client';

import { type InputHTMLAttributes, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Campo de senha com o "olhinho" para mostrar ou esconder o que foi digitado.
export default function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return <span className="password-field">
    <input {...props} type={visible ? 'text' : 'password'} />
    <button type="button" onClick={() => setVisible(current => !current)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={visible}>
      {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
    </button>
  </span>;
}
