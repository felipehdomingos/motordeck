-- Responsável por negociação e cota (equipe) e regras de automação que criam tarefas sozinhas.
ALTER TABLE public.vehicle_deals ADD COLUMN seller TEXT NOT NULL DEFAULT '' CHECK (length(seller) <= 120);
ALTER TABLE public.consortium_quotas ADD COLUMN seller TEXT NOT NULL DEFAULT '' CHECK (length(seller) <= 120);

ALTER TABLE public.crm_tasks ADD COLUMN auto_key TEXT CHECK (auto_key IS NULL OR length(auto_key) <= 200);
CREATE UNIQUE INDEX crm_tasks_auto_key_idx ON public.crm_tasks (tenant_id, auto_key) WHERE auto_key IS NOT NULL;

CREATE TABLE public.crm_automations (
  tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('vehicles', 'consortium')),
  kind TEXT NOT NULL CHECK (kind IN ('stale', 'proposal_followup', 'after_sale')),
  enabled BOOLEAN NOT NULL DEFAULT false,
  days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 365),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, area, kind)
);
