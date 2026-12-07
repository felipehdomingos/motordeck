-- Data da contemplação (prevista ou real) e a etapa "Contemplada".
ALTER TABLE public.consortium_quotas ADD COLUMN contemplation_date DATE;
ALTER TABLE public.consortium_quotas DROP CONSTRAINT consortium_quotas_status_check;
ALTER TABLE public.consortium_quotas ADD CONSTRAINT consortium_quotas_status_check CHECK (status IN ('new', 'simulated', 'proposal', 'negotiating', 'contemplated', 'contracted', 'lost'));
