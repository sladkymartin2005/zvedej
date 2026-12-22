-- =====================================================================
--  Závody (user_training.data.meets) nově nesou tělesnou hmotnost v den závodu kvůli Sinclairu.
--  Trenér ji bez zvláštního souhlasu (share_bodyweight) nesmí dostat – stejně jako hmotnost v deníku.
-- =====================================================================
create or replace function public.strip_bodyweight(p_data jsonb)
returns jsonb language sql immutable
set search_path = public
as $$
  select p_data
    || case when jsonb_typeof(p_data -> 'logs') = 'array' then jsonb_build_object('logs',
         coalesce((select jsonb_agg(l - 'bodyweight') from jsonb_array_elements(p_data -> 'logs') l), '[]'::jsonb))
       else '{}'::jsonb end
    || case when jsonb_typeof(p_data -> 'meets') = 'array' then jsonb_build_object('meets',
         coalesce((select jsonb_agg(m - 'bodyweight') from jsonb_array_elements(p_data -> 'meets') m), '[]'::jsonb))
       else '{}'::jsonb end
$$;
