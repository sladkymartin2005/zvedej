-- Volba „Ukázat kategorii ostatním“ (Upravit profil). Výchozí je zapnuto, tedy jako dosud.
-- Vypnuto: ročník, věková a hmotnostní kategorie v profiles jsou prázdné a skutečné hodnoty jsou jen
-- v profile_private, kam vidí jen vlastník. Ročník se skrývá také, protože by věkovou kategorii prozradil.
-- Nasadit před aplikací, která sloupce čte. Stará verze aplikace o nich neví a funguje dál.
alter table public.profiles add column if not exists show_category boolean not null default true;
grant select (show_category), insert (show_category), update (show_category) on public.profiles to authenticated;

alter table public.profile_private
  add column if not exists birth_year integer check (birth_year between 1920 and 2100),
  add column if not exists age_group text check (char_length(age_group) <= 10),
  add column if not exists weight_category text check (char_length(weight_category) <= 6);
grant insert (birth_year, age_group, weight_category), update (birth_year, age_group, weight_category)
  on public.profile_private to authenticated;

create or replace function public.profiles_protect()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  -- příznaky správce a blokace mění jen správce (nebo SQL editor / service role bez auth.uid())
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_admin := false;
      new.banned_at := null;
      new.ban_reason := null;
    else
      new.is_admin := old.is_admin;
      new.banned_at := old.banned_at;
      new.ban_reason := old.ban_reason;
    end if;
  end if;
  new.bodyweight := case
    when new.show_bodyweight then (select pp.bodyweight from public.profile_private pp where pp.user_id = new.id)
    else null
  end;
  if not new.show_category then
    new.birth_year := null;
    new.age_group := null;
    new.weight_category := null;
  end if;
  return new;
end $$;

-- Věk účtu bez data narození: ročník může být jen v soukromé části. Jinak beze změny.
create or replace function public.user_age(p_user uuid)
returns int language sql stable security definer
set search_path = public
as $$
  select coalesce(
    public.age_of((select birth_date from public.profile_private where user_id = p_user)),
    (select extract(year from current_date)::int - birth_year from public.profiles where id = p_user),
    (select extract(year from current_date)::int - birth_year from public.profile_private where user_id = p_user)
  )
$$;

-- Historie závodů: přítel nevidí ani kategorii u závodu, když ji má člověk skrytou. Jinak beze změny.
create or replace function public.friend_meets(p_user uuid)
returns jsonb language plpgsql stable security definer
set search_path = public
as $$
declare
  v_weight boolean;
  v_category boolean;
  v_meets jsonb;
begin
  if auth.uid() is null
     or not public.are_friends(auth.uid(), p_user)
     or public.is_blocked(auth.uid(), p_user) then
    return null;
  end if;
  select coalesce(p.show_bodyweight, false), coalesce(p.show_category, false)
    into v_weight, v_category from public.profiles p where p.id = p_user;
  select t.data -> 'meets' into v_meets from public.user_training t where t.user_id = p_user;
  if v_meets is null or jsonb_typeof(v_meets) <> 'array' then
    return '[]'::jsonb;
  end if;
  -- jen vyjmenovaná pole: co se do závodu přidá později, se přátelům samo neukáže
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m -> 'id',
      'date', m -> 'date',
      'name', m -> 'name',
      'place', m -> 'place',
      'organizer', m -> 'organizer',
      'clubId', m -> 'clubId',
      'clubName', m -> 'clubName',
      'snatch', m -> 'snatch',
      'cleanJerk', m -> 'cleanJerk',
      'weightCategory', case when v_category then m -> 'weightCategory' end,
      'rank', m -> 'rank',
      'updatedAt', m -> 'updatedAt',
      'bodyweight', case when v_weight then m -> 'bodyweight' end
    ))
    from jsonb_array_elements(v_meets) m
    where jsonb_typeof(m) = 'object'
  ), '[]'::jsonb);
end $$;
