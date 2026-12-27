-- =====================================================================
--  Vlastní obsah má člověk ve svých rukou: zprávu, kterou poslal, může
--  smazat a popisek svého videa opravit. Nahlášená zpráva zůstane správci
--  uložená v nahlášení (content_reports.snapshot).
-- =====================================================================

drop policy if exists "delete own messages" on public.messages;
create policy "delete own messages" on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()));
grant delete on public.messages to authenticated;

-- skryté video se do rozhodnutí nemění, stejně jako nejde smazat; filtr slov hlídá trigger challenge_videos_caption_text
drop policy if exists "users edit caption of own visible video" on public.challenge_videos;
create policy "users edit caption of own visible video" on public.challenge_videos for update to authenticated
  using (user_id = (select auth.uid()) and not hidden and not public.is_banned((select auth.uid())))
  with check (user_id = (select auth.uid()));
grant update (caption) on public.challenge_videos to authenticated;

-- Smazaný den deníku regenerace po sobě nechává čas smazání (stamps „well:<datum>“), aby se nevrátil z jiného zařízení.
-- Trenér bez souhlasu nesmí poznat ani to, že tam nějaký záznam byl.
create or replace function public.strip_for_coach(p_data jsonb, p_share_bodyweight boolean)
returns jsonb language sql immutable
set search_path = public
as $$
  select case
    when p_data is null then null
    when coalesce((p_data ->> 'wellnessShareCoach')::boolean, false) then d
    when jsonb_typeof(d -> 'stamps') = 'object' then
      jsonb_set(d - 'wellness', '{stamps}', (
        select coalesce(jsonb_object_agg(s.key, s.value), '{}') from jsonb_each(d -> 'stamps') s where s.key not like 'well:%'
      ))
    else d - 'wellness'
  end
  from (select case when p_share_bodyweight then p_data else public.strip_bodyweight(p_data) end as d) x
$$;

notify pgrst, 'reload schema';
