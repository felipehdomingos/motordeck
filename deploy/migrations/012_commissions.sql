-- Comissões por área. O valor é calculado no servidor (base x percentual em pontos-base) e pode virar uma conta a pagar.
CREATE TABLE public.commissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  client_id TEXT REFERENCES public.crm_clients(id) ON DELETE SET NULL,
  seller TEXT NOT NULL CHECK (length(seller) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 160),
  base_cents BIGINT NOT NULL CHECK (base_cents >= 0),
  percent_bp INTEGER NOT NULL CHECK (percent_bp BETWEEN 0 AND 10000),
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid')),
  paid_at DATE,
  finance_entry_id TEXT REFERENCES public.finance_entries(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX commissions_tenant_idx ON public.commissions (tenant_id, area, status, created_at DESC);
