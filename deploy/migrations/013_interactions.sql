-- Histórico de atendimento (ligações, WhatsApp, visitas) por cliente e área.
CREATE TABLE public.crm_interactions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  client_id TEXT NOT NULL REFERENCES public.crm_clients(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'phone', 'email', 'visit', 'other')),
  note TEXT NOT NULL CHECK (length(note) BETWEEN 1 AND 2000),
  author TEXT NOT NULL DEFAULT '' CHECK (length(author) <= 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_interactions_tenant_idx ON public.crm_interactions (tenant_id, area, created_at DESC);
CREATE INDEX crm_interactions_client_idx ON public.crm_interactions (client_id, created_at DESC);
