-- Propostas, agenda de retornos e financeiro (contas a pagar e a receber), sempre separados por área ('vehicles' | 'consortium').
CREATE TABLE public.crm_proposals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  client_id TEXT NOT NULL REFERENCES public.crm_clients(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 3000),
  value_cents BIGINT CHECK (value_cents >= 0),
  valid_until DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected')),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_proposals_tenant_idx ON public.crm_proposals (tenant_id, area, status, created_at DESC);

CREATE TABLE public.crm_tasks (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  client_id TEXT REFERENCES public.crm_clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  due_date DATE NOT NULL,
  done_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX crm_tasks_tenant_idx ON public.crm_tasks (tenant_id, area, due_date) WHERE done_at IS NULL;

CREATE TABLE public.finance_entries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  kind TEXT NOT NULL CHECK (kind IN ('payable', 'receivable')),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 160),
  party TEXT NOT NULL DEFAULT '' CHECK (length(party) <= 120),
  client_id TEXT REFERENCES public.crm_clients(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT '' CHECK (length(category) <= 60),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  due_date DATE NOT NULL,
  paid_at DATE,
  paid_cents BIGINT CHECK (paid_cents >= 0),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX finance_entries_tenant_idx ON public.finance_entries (tenant_id, area, kind, due_date);
