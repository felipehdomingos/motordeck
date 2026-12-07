-- Endereço do cliente (preenchido pelo CEP).
ALTER TABLE public.crm_clients
  ADD COLUMN zip TEXT NOT NULL DEFAULT '' CHECK (zip ~ '^[0-9]{0,8}$'),
  ADD COLUMN street TEXT NOT NULL DEFAULT '' CHECK (length(street) <= 160),
  ADD COLUMN address_number TEXT NOT NULL DEFAULT '' CHECK (length(address_number) <= 20),
  ADD COLUMN complement TEXT NOT NULL DEFAULT '' CHECK (length(complement) <= 100),
  ADD COLUMN neighborhood TEXT NOT NULL DEFAULT '' CHECK (length(neighborhood) <= 100);
