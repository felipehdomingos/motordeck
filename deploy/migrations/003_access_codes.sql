-- Código de acesso de 8 dígitos, junto do link: guardado só como hash, com limite de tentativas.
ALTER TABLE public.admin_password_resets ADD COLUMN code_hash TEXT;
ALTER TABLE public.admin_password_resets ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.admin_password_resets ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();
