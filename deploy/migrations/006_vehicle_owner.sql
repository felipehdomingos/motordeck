-- Um cadastro só de veículos: o mesmo registro alimenta o site e o CRM.
-- (crm_vehicles existiu só em desenvolvimento; some aqui se tiver sido criada.)
DROP TABLE IF EXISTS public.crm_vehicles;
ALTER TABLE public.vehicles ADD COLUMN owner_id TEXT REFERENCES public.crm_clients(id) ON DELETE RESTRICT;
ALTER TABLE public.vehicles ADD COLUMN kind TEXT NOT NULL DEFAULT 'owned' CHECK (kind IN ('intermediary', 'owned', 'partner', 'wholesale'));
ALTER TABLE public.vehicles ADD COLUMN owner_price NUMERIC(14, 2) CHECK (owner_price >= 0);
ALTER TABLE public.vehicles ADD COLUMN minimum_price NUMERIC(14, 2) CHECK (minimum_price >= 0);
CREATE INDEX vehicles_owner_idx ON public.vehicles (owner_id);
