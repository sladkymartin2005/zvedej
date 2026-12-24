-- Věková hranice registrace: Česko od 15 let, Slovensko a jinde od 16 (čl. 8 GDPR, § 7 zákona č. 110/2019 Sb.).
-- Mladší se nezaregistrují vůbec, takže souhlas rodičů končí i se svými údaji. Nasadit až po aplikaci,
-- která ho už nepoužívá.

-- Pojistka: migrace nesmí omezit ani smazat nikoho a nic skutečného. Když něco najde, neprovede se celá.
do $$
begin
  if exists (select 1 from public.profile_private
              where parent_consent_required or parent_consent_at is not null or parent_name is not null
                 or parent_email is not null or parent_token is not null) then
    raise exception 'V databázi jsou údaje o souhlasu rodičů, nejdřív je potřeba rozhodnout, co s nimi';
  end if;
  if exists (select 1 from public.profile_private
              where birth_date > current_date - case when country = 'CZ' then interval '15 years' else interval '16 years' end) then
    raise exception 'V databázi je účet pod novou věkovou hranicí, nejdřív je potřeba rozhodnout, co s ním';
  end if;
end $$;

create function public.min_age(p_country text) returns integer
language sql immutable set search_path = public
as $$ select case when p_country = 'CZ' then 15 else 16 end $$;
revoke execute on function public.min_age(text) from public, anon, authenticated;

-- Omezený účet: host a účet bez data narození (registrace mimo aplikaci).
create or replace function public.is_restricted() returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    public.is_anon()
    or not exists (select 1 from public.profile_private where user_id = auth.uid() and birth_date is not null)
  )
$$;

create or replace function public.profiles_guest_guard() returns trigger
language plpgsql security definer set search_path = public, auth
as $$
declare
  v_avatars constant text := 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/avatars/';
begin
  if auth.uid() is not null and new.avatar_url is not null
     and (tg_op = 'INSERT' or new.avatar_url is distinct from old.avatar_url)
     and new.avatar_url !~ ('^' || replace(v_avatars, '.', '\.') || new.id::text || '/[A-Za-z0-9._-]{1,120}$') then
    raise exception 'INVALID_AVATAR';
  end if;
  -- při registraci hosta (trigger handle_new_user) ještě není JWT, proto i kontrola v auth.users
  if public.is_anon() or coalesce((select u.is_anonymous from auth.users u where u.id = new.id), false)
     or exists (select 1 from public.profile_private pp where pp.user_id = new.id and pp.birth_date is null) then
    new.is_coach := false;
    new.is_public := false;
  end if;
  return new;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_birth date;
  v_terms timestamptz;
  v_country text;
  v_age int;
begin
  begin
    v_birth := nullif(new.raw_user_meta_data ->> 'birth_date', '')::date;
  exception when others then
    v_birth := null;
  end;
  begin
    v_terms := nullif(new.raw_user_meta_data ->> 'terms_accepted_at', '')::timestamptz;
  exception when others then
    v_terms := null;
  end;
  v_country := coalesce(nullif(new.raw_user_meta_data ->> 'country', ''), 'CZ');
  if v_country not in ('CZ', 'SK', 'OTHER') then
    v_country := 'OTHER';
  end if;
  v_age := public.age_of(v_birth);
  if v_age is not null and v_age < public.min_age(v_country) then
    raise exception 'UNDER_AGE';
  end if;

  insert into public.profiles (id, first_name, last_name, birth_year, is_public)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 60),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 60),
    extract(year from v_birth)::integer,
    -- nezletilí a účty bez data narození jsou ve vyhledávání ve výchozím stavu skrytí
    coalesce(v_age, 0) >= 18
  )
  on conflict (id) do nothing;

  insert into public.profile_private (user_id, birth_date, terms_accepted_at, country, terms_version)
  values (new.id, v_birth, v_terms, v_country, nullif(new.raw_user_meta_data ->> 'terms_version', ''))
  on conflict (user_id) do nothing;
  return new;
end $$;

-- Údaje z registrace doplní host (i opakovaně, než účet potvrdí) nebo účet, kterému datum narození chybí.
-- Hotový účet si tudy věk nezmění.
create or replace function public.complete_registration(p_first text, p_last text, p_birth date, p_country text default 'CZ', p_terms_version text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_country text := case when p_country in ('CZ', 'SK') then p_country else 'OTHER' end;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from auth.users u where u.id = me and u.is_anonymous)
     and exists (select 1 from public.profile_private where user_id = me and birth_date is not null) then
    raise exception 'ALREADY_REGISTERED';
  end if;
  if p_birth is null or public.age_of(p_birth) < public.min_age(v_country) then
    raise exception 'UNDER_AGE';
  end if;
  insert into public.profile_private (user_id, birth_date, terms_accepted_at, country, terms_version)
  values (me, p_birth, now(), v_country, p_terms_version)
  on conflict (user_id) do update
     set birth_date = excluded.birth_date,
         terms_accepted_at = excluded.terms_accepted_at,
         country = excluded.country,
         terms_version = excluded.terms_version;
  update public.profiles
     set first_name = left(btrim(coalesce(p_first, '')), 60),
         last_name = left(btrim(coalesce(p_last, '')), 60),
         birth_year = extract(year from p_birth)::integer
   where id = me;
end $$;

-- ===================================================================== konec souhlasu rodičů
drop function public.request_parent_consent(text);
drop function public.parent_consent_info(uuid);
drop function public.confirm_parent_consent(uuid, text, text);
drop function public.parent_consent_mail(uuid);
drop function public.admin_revoke_parent_consent(uuid);
drop function public.needs_parent(uuid);
drop function public.consent_age(text);
drop function public.min_age();

alter table public.profile_private
  drop column parent_consent_required,
  drop column parent_consent_at,
  drop column parent_name,
  drop column parent_email,
  drop column parent_token,
  drop column parent_requested_at,
  drop column parent_mailed_at;
