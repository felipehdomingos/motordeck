-- CRM do painel: cadastro de clientes, isolado por tenant. Os veículos ficam em `vehicles` (ver 006).
CREATE TABLE public.crm_clients (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  phone TEXT NOT NULL CHECK (phone ~ '^[0-9]{10,13}$'),
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  do_not_contact BOOLEAN NOT NULL DEFAULT false,
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX crm_clients_tenant_phone_key ON public.crm_clients (tenant_id, phone);
CREATE INDEX crm_clients_tenant_name_idx ON public.crm_clients (tenant_id, archived, lower(name));
