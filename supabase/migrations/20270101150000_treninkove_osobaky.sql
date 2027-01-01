-- Volba „Ukázat tréninkové osobáky ostatním“ (Upravit profil). Výchozí je vypnuto, tedy jako dosud.
-- Tréninková data (user_training) dál čte jen vlastník; funkce z nich vydá jen dvě čísla, a to jen se svolením
-- a jen tomu, kdo vidí profil (stejné podmínky jako can_see_profile, zablokovaný ani host nic nedostane).
-- Nasadit před aplikací, která sloupec čte. Stará verze aplikace o něm neví a funguje dál.
alter table public.profiles add column if not exists show_training_prs boolean not null default false;
grant select (show_training_prs), insert (show_training_prs), update (show_training_prs) on public.profiles to authenticated;

create or replace function public.shared_training_prs(p_user uuid)
returns jsonb language plpgsql stable security definer
set search_path = public
as $$
declare
  v_data jsonb;
begin
  if auth.uid() is null or public.is_anon() or public.is_blocked(auth.uid(), p_user) then
    return null;
  end if;
  if not exists (
    select 1 from public.profiles p
     where p.id = p_user and p.show_training_prs
       and (p.id = auth.uid() or p.is_public or p.is_coach
         or public.are_friends(auth.uid(), p.id)
         or exists (select 1 from public.coach_links c
                     where c.status = 'accepted'
                       and ((c.coach_id = p.id and c.athlete_id = auth.uid()) or (c.coach_id = auth.uid() and c.athlete_id = p.id)))
         or exists (select 1 from public.challenge_videos v where v.user_id = p.id and not v.hidden))
  ) then
    return null;
  end if;
  select t.data into v_data from public.user_training t where t.user_id = p_user;
  -- stejný výpočet jako trainingPrs v aplikaci: nejtěžší odtrénovaná série
  return jsonb_build_object(
    'snatch', (select max((kg #>> '{}')::numeric) from jsonb_path_query(v_data,
      '$.logs[*].exercises[*] ? (@.exerciseId == "snatch").sets[*] ? (@.done == true && @.kg > 0).kg') kg),
    'cleanJerk', (select max((kg #>> '{}')::numeric) from jsonb_path_query(v_data,
      '$.logs[*].exercises[*] ? (@.exerciseId == "clean_jerk").sets[*] ? (@.done == true && @.kg > 0).kg') kg)
  );
end $$;
revoke execute on function public.shared_training_prs(uuid) from public, anon;
grant execute on function public.shared_training_prs(uuid) to authenticated;
notify pgrst, 'reload schema';
