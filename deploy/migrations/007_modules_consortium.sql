-- Módulos liberados por cliente (o que ele contratou) e o cadastro de cotas de consórcio.
ALTER TABLE public.tenants ADD COLUMN modules TEXT[] NOT NULL DEFAULT ARRAY['vehicles']::text[];
ALTER TABLE public.tenants ADD CONSTRAINT tenants_modules_check CHECK (modules <@ ARRAY['vehicles', 'consortium']::text[]);

CREATE TABLE public.consortium_quotas (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES public.crm_clients(id) ON DELETE RESTRICT,
  administrator TEXT NOT NULL DEFAULT 'Embracon' CHECK (length(administrator) BETWEEN 1 AND 80),
  segment TEXT NOT NULL DEFAULT 'auto' CHECK (segment IN ('auto', 'moto', 'imovel', 'pesados', 'servicos')),
  plan TEXT NOT NULL DEFAULT '' CHECK (length(plan) <= 120),
  credit_cents BIGINT CHECK (credit_cents >= 0),
  term_months INTEGER CHECK (term_months BETWEEN 1 AND 600),
  installment_cents BIGINT CHECK (installment_cents >= 0),
  bid_cents BIGINT CHECK (bid_cents >= 0),
  group_code TEXT NOT NULL DEFAULT '' CHECK (length(group_code) <= 40),
  objective TEXT NOT NULL DEFAULT '' CHECK (length(objective) <= 300),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'simulated', 'proposal', 'negotiating', 'contracted', 'lost')),
  next_return DATE,
  simulation_source TEXT NOT NULL DEFAULT 'manual' CHECK (simulation_source IN ('manual', 'api')),
  simulation_ref TEXT NOT NULL DEFAULT '' CHECK (length(simulation_ref) <= 200),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX consortium_quotas_tenant_idx ON public.consortium_quotas (tenant_id, status, created_at DESC);
CREATE INDEX consortium_quotas_client_idx ON public.consortium_quotas (client_id);
CREATE INDEX consortium_quotas_return_idx ON public.consortium_quotas (tenant_id, next_return) WHERE next_return IS NOT NULL;
