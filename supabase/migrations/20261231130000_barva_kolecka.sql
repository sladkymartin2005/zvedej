-- Barva kolečka s iniciálami pro toho, kdo nemá profilovou fotku. Prázdné = výchozí modrá.
-- Nasadit před aplikací, která sloupec čte. Stará verze aplikace o něm neví a funguje dál.
alter table public.profiles add column if not exists avatar_color text
  constraint profiles_avatar_color_known
  check (avatar_color in ('blue', 'red', 'orange', 'green', 'teal', 'purple', 'pink', 'gray'));

grant select (avatar_color), insert (avatar_color), update (avatar_color) on public.profiles to authenticated;

-- Trenér a svěřenec: karta druhé strany má barvu i u nevyřízené pozvánky (jako fotku). Jinak beze změny.
create or replace function public.profile_card(p public.profiles, p_full boolean) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'avatar_url', p.avatar_url,
           'avatar_color', p.avatar_color)
      || case when p_full then jsonb_build_object(
           'motto', p.motto, 'club_id', p.club_id, 'gender', p.gender, 'birth_year', p.birth_year, 'age_group', p.age_group,
           'weight_category', p.weight_category, 'pr_snatch', p.pr_snatch, 'pr_clean_jerk', p.pr_clean_jerk,
           'show_bodyweight', p.show_bodyweight, 'show_activity', p.show_activity, 'is_public', p.is_public,
           'is_coach', p.is_coach, 'created_at', p.created_at)
         else '{}'::jsonb end
$$;
