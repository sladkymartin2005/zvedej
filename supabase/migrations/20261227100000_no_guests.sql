-- Konec vstupu bez registrace: do Zvedej se jde jen s účtem (a tím i s kontrolou věku).
-- Nasadit až po aplikaci bez tlačítka „Začít hned bez registrace“ a až budou chodit potvrzovací e-maily všem.
-- Současní hosté nic neztratí: tréninky mají dál pod svým id a převedou se jim do účtu.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_birth date;
  v_terms timestamptz;
  v_country text;
  v_age int;
begin
  if new.is_anonymous then
    raise exception 'ACCOUNT_REQUIRED';
  end if;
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

-- Dosavadní host vidí a mění už jen svoje věci, dokud si nezaloží účet.
create or replace function public.can_see_profile(p_id uuid, p_public boolean, p_coach boolean) returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    p_id = auth.uid()
    or public.is_admin()
    or (
      not public.is_anon()
      and not exists (select 1 from public.user_blocks b where b.blocker_id = p_id and b.blocked_id = auth.uid())
      and (
        p_public or p_coach
        or exists (select 1 from public.challenge_videos v where v.user_id = p_id and not v.hidden)
        or exists (select 1 from public.friendships f
                    where (f.requester_id = p_id and f.addressee_id = auth.uid())
                       or (f.requester_id = auth.uid() and f.addressee_id = p_id and f.status = 'accepted'))
        or exists (select 1 from public.coach_links c
                    where (c.coach_id = p_id and c.athlete_id = auth.uid())
                       or (c.coach_id = auth.uid() and c.athlete_id = p_id and c.status = 'accepted'))
        or exists (select 1 from public.messages m where m.sender_id = p_id and m.recipient_id = auth.uid())
        or exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p_id)
      )
    )
  )
$$;

drop policy if exists "visible videos are public" on public.challenge_videos;
create policy "visible videos are public" on public.challenge_videos for select to authenticated
  using (
    user_id = (select auth.uid())
    or (not hidden
        and not (select public.is_anon())
        and user_id not in (select public.blocked_pairs()))
  );
drop function public.guest_can_watch(uuid);

drop policy if exists "winners are public" on public.monthly_winners;
create policy "winners are public" on public.monthly_winners for select to authenticated
  using (not (select public.is_anon()));
