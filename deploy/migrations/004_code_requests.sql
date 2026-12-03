-- Quando o cliente pediu o código por conta própria: controla o intervalo de 60 s e a validade de 15 min.
ALTER TABLE public.admin_password_resets ADD COLUMN code_requested_at TIMESTAMPTZ;
