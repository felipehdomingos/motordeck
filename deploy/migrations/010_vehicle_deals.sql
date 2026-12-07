-- Funil de negociações de veículos (o funil do consórcio são as próprias cotas, em consortium_quotas.status).
CREATE TABLE public.vehicle_deals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES public.crm_clients(id) ON DELETE RESTRICT,
  interest TEXT NOT NULL DEFAULT '' CHECK (length(interest) <= 160),
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'visit', 'proposal', 'negotiating', 'won', 'lost')),
  value_cents BIGINT CHECK (value_cents >= 0),
  next_return DATE,
  lost_reason TEXT NOT NULL DEFAULT '' CHECK (length(lost_reason) <= 200),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX vehicle_deals_tenant_idx ON public.vehicle_deals (tenant_id, stage, created_at DESC);
CREATE INDEX vehicle_deals_client_idx ON public.vehicle_deals (client_id);
