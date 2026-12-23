-- Zpevnění databáze před veřejným vydáním (12/2026, postup nasazení v docs/vydani/vydani.md).
--
-- Pořadí nasazení: nejdřív aplikace (umí nové druhy oznámení), potom tahle migrace, nakonec Edge Functions
-- r2-video, moderation-sync a parent-consent-mail. Migraci lze pustit opakovaně. Nic z uživatelských dat nemaže.
-- Návrat: funkce a pravidla obnoví původní migrace, nové sloupce a tabulka rate_events mohou zůstat.
--
-- Testy: supabase/tests/run.sh (každý bod níže tam má kontrolu, která bez migrace neprojde).

-- ===================================================================== nové sloupce a tabulky
alter table public.challenge_videos add column if not exists hidden_reason text;
alter table public.challenge_videos drop constraint if exists challenge_videos_hidden_reason_check;
alter table public.challenge_videos add constraint challenge_videos_hidden_reason_check
  check (hidden_reason in ('reports', 'admin', 'ban', 'consent'));

alter table public.moderation_notices add column if not exists video_id uuid references public.challenge_videos (id) on delete set null;
alter table public.moderation_notices drop constraint if exists moderation_notices_kind_check;
alter table public.moderation_notices add constraint moderation_notices_kind_check
  check (kind in ('content_removed', 'content_hidden', 'content_restored', 'banned', 'unbanned',
                  'appeal_upheld', 'appeal_granted', 'report_actioned', 'report_dismissed'));

alter table public.profile_private add column if not exists parent_mailed_at timestamptz;

-- Počítadlo akcí pro limity proti zahlcení. Jen pro funkce níže, klient k němu nemá přístup.
create table if not exists public.rate_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup on public.rate_events (user_id, action, created_at);
alter table public.rate_events enable row level security;

-- Nejvyšší velikost uložených dat (běžný účet má řádově kB, limit je pojistka proti zneužití úložiště).
alter table public.user_training drop constraint if exists user_training_size;
alter table public.user_training add constraint user_training_size check (pg_column_size(data) <= 8 * 1024 * 1024);
alter table public.assigned_plans drop constraint if exists assigned_plans_size;
alter table public.assigned_plans add constraint assigned_plans_size check (pg_column_size(plan) <= 512 * 1024);

-- ===================================================================== kdo je kdo
-- Správce, který má zapnuté dvoufázové ověření, má správcovská práva až po zadání kódu (aal2).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.is_admin
       and (auth.jwt() ->> 'aal' = 'aal2'
            or not exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'))
      from public.profiles p where p.id = auth.uid()
  ), false)
$$;

-- Stav cizího účtu (čeká na souhlas rodiče, je zablokovaný) se dozví jen správce.
create or replace function public.needs_parent(p_user uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select (auth.uid() is null or p_user = auth.uid() or public.is_admin())
     and coalesce((select parent_consent_required and parent_consent_at is null
                     from public.profile_private where user_id = p_user), false)
$$;
create or replace function public.is_banned(p_user uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select (auth.uid() is null or p_user = auth.uid() or public.is_admin())
     and coalesce((select banned_at is not null from public.profiles where id = p_user), false)
$$;

-- Omezený účet: host, dítě bez souhlasu rodiče a nově i účet bez data narození (registrace mimo aplikaci).
create or replace function public.is_restricted() returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    public.is_anon()
    or public.needs_parent(auth.uid())
    or not exists (select 1 from public.profile_private where user_id = auth.uid() and birth_date is not null)
  )
$$;

-- ===================================================================== kdo koho vidí
-- Kdo mě zablokoval / s kým mám blokaci (kterýmkoli směrem). Volá se v pravidlech jednou za dotaz.
create or replace function public.blocked_me() returns setof uuid
language sql stable security definer set search_path = public
as $$ select blocker_id from public.user_blocks where blocked_id = auth.uid() $$;
create or replace function public.blocked_pairs() returns setof uuid
language sql stable security definer set search_path = public
as $$
  select blocker_id from public.user_blocks where blocked_id = auth.uid()
  union
  select blocked_id from public.user_blocks where blocker_id = auth.uid()
$$;

-- Vztah odkryje profil, jen když ho navázal (nebo potvrdil) majitel profilu.
-- Žádost o přátelství, pozvání od trenéra ani zpráva odeslaná cizím člověkem už skrytý profil neukáže.
create or replace function public.can_see_profile(p_id uuid, p_public boolean, p_coach boolean) returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    p_id = auth.uid()
    or public.is_admin()
    or (
      not exists (select 1 from public.user_blocks b where b.blocker_id = p_id and b.blocked_id = auth.uid())
      and (
        exists (select 1 from public.friendships f
                 where (f.requester_id = p_id and f.addressee_id = auth.uid())
                    or (f.requester_id = auth.uid() and f.addressee_id = p_id and f.status = 'accepted'))
        or exists (select 1 from public.coach_links c
                    where (c.coach_id = p_id and c.athlete_id = auth.uid())
                       or (c.coach_id = auth.uid() and c.athlete_id = p_id and c.status = 'accepted'))
        or exists (select 1 from public.messages m where m.sender_id = p_id and m.recipient_id = auth.uid())
        or exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p_id)
        or (
          (p_public or p_coach
            or exists (select 1 from public.challenge_videos v where v.user_id = p_id and not v.hidden))
          and (not public.is_anon() or not public.is_minor(p_id))
        )
      )
    )
  )
$$;

-- Host smí video vidět, jen když jeho autor není nezletilý. Přihlášenému účtu funkce nic neprozradí.
create or replace function public.guest_can_watch(p_owner uuid) returns boolean
language sql stable security definer set search_path = public
as $$ select public.is_anon() and not public.is_minor(p_owner) $$;

-- První část platí pro běžné veřejné profily a vyhodnotí se bez volání funkce nad každým řádkem
-- (vyhledávání a žebříčky), zbytek řeší can_see_profile.
drop policy if exists "profiles visible by relationship or public" on public.profiles;
create policy "profiles visible by relationship or public" on public.profiles for select to authenticated
  using (
    ((is_public or is_coach)
      and not (select public.is_anon())
      and id not in (select public.blocked_me()))
    or public.can_see_profile(id, is_public, is_coach)
  );

drop policy if exists "visible videos are public" on public.challenge_videos;
create policy "visible videos are public" on public.challenge_videos for select to authenticated
  using (
    user_id = (select auth.uid())
    or (not hidden
        and user_id not in (select public.blocked_pairs())
        and (not (select public.is_anon()) or public.guest_can_watch(user_id)))
  );

drop policy if exists "winners are public" on public.monthly_winners;
create policy "winners are public" on public.monthly_winners for select to authenticated using (true);

-- Počty členů klubů jsou jen součty veřejných profilů; bez kontroly řádek po řádku.
create or replace function public.club_member_counts() returns table (club_id integer, members bigint)
language sql stable security definer set search_path = public
as $$ select p.club_id, count(*) from public.profiles p where p.is_public and p.club_id is not null group by p.club_id $$;

-- Hledání běží přímým dotazem z aplikace, funkce od omezení sloupců (N-03) nefungovala.
drop function if exists public.search_profiles(text, integer, integer);

-- ===================================================================== trenér a svěřenci
-- Sloupce profilu, které smí vidět druhá strana (nikdy is_admin, banned_at, ban_reason).
create or replace function public.profile_card(p public.profiles, p_full boolean) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'avatar_url', p.avatar_url)
      || case when p_full then jsonb_build_object(
           'motto', p.motto, 'club_id', p.club_id, 'gender', p.gender, 'birth_year', p.birth_year, 'age_group', p.age_group,
           'weight_category', p.weight_category, 'pr_snatch', p.pr_snatch, 'pr_clean_jerk', p.pr_clean_jerk,
           'show_bodyweight', p.show_bodyweight, 'show_activity', p.show_activity, 'is_public', p.is_public,
           'is_coach', p.is_coach, 'created_at', p.created_at)
         else '{}'::jsonb end
$$;

create or replace function public.coach_team()
returns table (athlete_id uuid, status text, share_bodyweight boolean, created_at timestamptz, profile jsonb, maxes jsonb,
               recent_logs jsonb, recent_wellness jsonb, plan_weekdays jsonb)
language sql stable security definer set search_path = public
as $$
  select l.athlete_id, l.status, l.share_bodyweight, l.created_at,
         public.profile_card(p, l.status = 'accepted')
           || case when l.share_bodyweight and l.status = 'accepted'
                   then jsonb_build_object('bodyweight', pp.bodyweight) else '{}'::jsonb end,
         case when l.status = 'accepted' then coalesce(t.data -> 'maxes', '{}'::jsonb) else '{}'::jsonb end,
         case when l.status = 'accepted' then coalesce((
           select jsonb_agg(case when l.share_bodyweight then x else x - 'bodyweight' end)
             from jsonb_array_elements(t.data -> 'logs') x
            where (x ->> 'date') >= to_char(current_date - 60, 'YYYY-MM-DD')
         ), '[]'::jsonb) else '[]'::jsonb end,
         case when l.status = 'accepted' and coalesce((t.data ->> 'wellnessShareCoach')::boolean, false) then coalesce((
           select jsonb_agg(w)
             from jsonb_array_elements(t.data -> 'wellness') w
            where (w ->> 'date') >= to_char(current_date - 14, 'YYYY-MM-DD')
         ), '[]'::jsonb) else '[]'::jsonb end,
         case when l.status = 'accepted' then coalesce((
           select jsonb_agg(distinct (wd)::int)
             from jsonb_array_elements(t.data -> 'plans') pl,
                  jsonb_array_elements(pl -> 'days') d,
                  jsonb_array_elements_text(d -> 'weekdays') wd
            where pl ->> 'status' = 'active'
              and (pl ->> 'startDate') <= to_char(current_date, 'YYYY-MM-DD')
              and (pl ->> 'endDate' is null or (pl ->> 'endDate') >= to_char(current_date, 'YYYY-MM-DD'))
         ), '[]'::jsonb) else '[]'::jsonb end
    from public.coach_links l
    join public.profiles p on p.id = l.athlete_id
    left join public.profile_private pp on pp.user_id = l.athlete_id
    left join public.user_training t on t.user_id = l.athlete_id
   where l.coach_id = auth.uid()
   order by l.status, p.last_name, p.first_name
$$;

create or replace function public.my_coaches()
returns table (coach_id uuid, status text, share_bodyweight boolean, created_at timestamptz, profile jsonb)
language sql stable security definer set search_path = public
as $$
  select l.coach_id, l.status, l.share_bodyweight, l.created_at, public.profile_card(p, true)
    from public.coach_links l join public.profiles p on p.id = l.coach_id
   where l.athlete_id = auth.uid()
   order by l.status desc, l.created_at
$$;

-- ===================================================================== profil
-- Fotka profilu jen z vlastní složky v úložišti (cizí adresa by prozradila, kdo a kdy si profil otevřel).
-- Host a omezený účet nejsou veřejní ani trenéři.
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
     or exists (select 1 from public.profile_private pp where pp.user_id = new.id
                 and (pp.birth_date is null or (pp.parent_consent_required and pp.parent_consent_at is null))) then
    new.is_coach := false;
    new.is_public := false;
  end if;
  return new;
end $$;

-- ===================================================================== registrace a souhlas rodiče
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
  if v_age is not null and v_age < public.min_age() then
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

  insert into public.profile_private (user_id, birth_date, terms_accepted_at, country, parent_consent_required, terms_version)
  values (
    new.id, v_birth, v_terms, v_country,
    v_age is not null and v_age < public.consent_age(v_country),
    nullif(new.raw_user_meta_data ->> 'terms_version', '')
  )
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
  v_age int := public.age_of(p_birth);
  v_country text := case when p_country in ('CZ', 'SK') then p_country else 'OTHER' end;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from auth.users u where u.id = me and u.is_anonymous)
     and exists (select 1 from public.profile_private where user_id = me and birth_date is not null) then
    raise exception 'ALREADY_REGISTERED';
  end if;
  if p_birth is null or v_age < public.min_age() then
    raise exception 'UNDER_AGE';
  end if;
  insert into public.profile_private (user_id, birth_date, terms_accepted_at, country, parent_consent_required, terms_version)
  values (me, p_birth, now(), v_country, v_age < public.consent_age(v_country), p_terms_version)
  on conflict (user_id) do update
     set birth_date = excluded.birth_date,
         terms_accepted_at = excluded.terms_accepted_at,
         country = excluded.country,
         parent_consent_required = excluded.parent_consent_required,
         terms_version = excluded.terms_version;
  update public.profiles
     set first_name = left(btrim(coalesce(p_first, '')), 60),
         last_name = left(btrim(coalesce(p_last, '')), 60),
         birth_year = extract(year from p_birth)::integer
   where id = me;
end $$;

create or replace function public.request_parent_consent(p_parent_email text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_parent_email, '')));
  v_token uuid := gen_random_uuid();
  v_old public.profile_private%rowtype;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    raise exception 'INVALID_EMAIL';
  end if;
  if v_email = (select lower(u.email) from auth.users u where u.id = me) then
    raise exception 'OWN_EMAIL';
  end if;
  select * into v_old from public.profile_private where user_id = me;
  if v_old.parent_consent_required is not true or v_old.parent_consent_at is not null then
    raise exception 'NOT_NEEDED';
  end if;
  -- opakované klepnutí se stejným e-mailem do 2 minut vrátí tentýž odkaz
  if v_old.parent_token is not null and v_old.parent_email = v_email and v_old.parent_requested_at > now() - interval '2 minutes' then
    return v_old.parent_token;
  end if;
  perform public.rate_limit('parent_consent', 5, interval '1 day');
  update public.profile_private
     set parent_email = v_email, parent_token = v_token, parent_requested_at = now(), parent_mailed_at = null
   where user_id = me;
  return v_token;
end $$;

-- E-mail rodiči: ke každé žádosti nejvýš jeden (volá Edge Function parent-consent-mail).
drop function if exists public.parent_consent_mail(uuid);
create function public.parent_consent_mail(p_token uuid) returns table (parent_email text, child_first_name text)
language sql security definer set search_path = public
as $$
  update public.profile_private pp set parent_mailed_at = now()
    from public.profiles p
   where p.id = pp.user_id and pp.parent_token = p_token and pp.parent_consent_at is null and pp.parent_mailed_at is null
  returning pp.parent_email, p.first_name
$$;

-- Dítě si souhlas nepotvrdí samo: ne ze svého účtu a ne se svým e-mailem. (Totožnost rodiče to neprokazuje,
-- viz docs/COMPLIANCE.md – k tomu slouží odeslání odkazu na e-mail rodiče.)
create or replace function public.confirm_parent_consent(p_token uuid, p_parent_name text, p_parent_email text) returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_child uuid;
begin
  if coalesce(char_length(btrim(p_parent_name)), 0) < 3 or btrim(coalesce(p_parent_email, '')) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID';
  end if;
  select user_id into v_child from public.profile_private where parent_token = p_token and parent_consent_at is null;
  if v_child is null then
    return false;
  end if;
  if v_child = auth.uid() then
    raise exception 'SELF_CONFIRM';
  end if;
  if lower(btrim(p_parent_email)) = (select lower(u.email) from auth.users u where u.id = v_child) then
    raise exception 'OWN_EMAIL';
  end if;
  update public.profile_private
     set parent_consent_at = now(), parent_name = left(btrim(p_parent_name), 120), parent_email = left(btrim(p_parent_email), 200), parent_token = null
   where user_id = v_child;
  return true;
end $$;

-- Odvolání souhlasu rodiče vrátí účet do stavu před souhlasem: jen deník, nic veřejného a žádné vazby.
create or replace function public.admin_revoke_parent_consent(p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  update public.profile_private set parent_consent_at = null, parent_token = null where user_id = p_user and parent_consent_required;
  if not found then
    return;
  end if;
  update public.profiles set is_public = false, is_coach = false where id = p_user;
  delete from public.friendships where p_user in (requester_id, addressee_id);
  delete from public.coach_links where p_user in (coach_id, athlete_id);
  update public.challenge_videos set hidden = true, hidden_reason = 'consent' where user_id = p_user and not hidden;
end $$;

-- ===================================================================== limity proti zahlcení
create or replace function public.rate_limit(p_action text, p_max integer, p_window interval) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    return; -- serverové funkce a správa databáze
  end if;
  if (select count(*) from public.rate_events
       where user_id = auth.uid() and action = p_action and created_at > now() - p_window) >= p_max then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.rate_events (user_id, action) values (auth.uid(), p_action);
end $$;

-- společný trigger: název akce a nejvyšší počet za 24 hodin jsou parametry triggeru
create or replace function public.rate_limit_insert() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.rate_limit(tg_argv[0], tg_argv[1]::integer, interval '1 day');
  return new;
end $$;
drop trigger if exists friendships_rate_limit on public.friendships;
create trigger friendships_rate_limit before insert on public.friendships
  for each row execute function public.rate_limit_insert('friend_request', '40');
drop trigger if exists coach_links_rate_limit on public.coach_links;
create trigger coach_links_rate_limit before insert on public.coach_links
  for each row execute function public.rate_limit_insert('coach_invite', '60');
drop trigger if exists workout_comments_rate_limit on public.workout_comments;
create trigger workout_comments_rate_limit before insert on public.workout_comments
  for each row execute function public.rate_limit_insert('comment', '400');
drop trigger if exists content_reports_rate_limit on public.content_reports;
create trigger content_reports_rate_limit before insert on public.content_reports
  for each row when (new.kind <> 'external' and new.status = 'open') execute function public.rate_limit_insert('report', '40');

create index if not exists messages_sender on public.messages (sender_id, created_at desc);
create or replace function public.messages_before_insert() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_trusted boolean;
begin
  new.created_at := now();
  new.read_at := null;
  if public.is_banned(new.sender_id) then
    raise exception 'BANNED';
  end if;
  if public.is_blocked(new.sender_id, new.recipient_id) then
    raise exception 'BLOCKED';
  end if;
  if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.created_at > now() - interval '1 hour') >= 300 then
    raise exception 'RATE_LIMIT';
  end if;
  v_trusted := public.are_friends(new.sender_id, new.recipient_id)
    or public.is_coach_of(new.sender_id, new.recipient_id)
    or public.is_coach_of(new.recipient_id, new.sender_id);
  -- dítěti může psát jen přítel nebo jeho trenér (a dítě jen jim)
  if not v_trusted and (public.is_minor(new.recipient_id) or public.is_minor(new.sender_id)) then
    raise exception 'MINOR_PROTECTED';
  end if;
  if not v_trusted then
    if exists (select 1 from public.messages m where m.sender_id = new.recipient_id and m.recipient_id = new.sender_id) then
      return new; -- příjemce už odpověděl, konverzace je otevřená
    end if;
    if (select count(*) from public.messages m where m.sender_id = new.sender_id and m.recipient_id = new.recipient_id) >= 3 then
      raise exception 'MESSAGE_REQUEST_LIMIT';
    end if;
    -- nejvýš 20 nových cizích lidí za den
    if not exists (select 1 from public.messages m where m.sender_id = new.sender_id and m.recipient_id = new.recipient_id) then
      perform public.rate_limit('message_request', 20, interval '1 day');
    end if;
  end if;
  return new;
end $$;

-- ===================================================================== oznámení do prohlížeče
-- Odběr jen u skutečných služeb prohlížečů.
create or replace function public.register_web_push(p_sub jsonb, p_lang text, p_coach boolean, p_messages boolean) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_endpoint text := p_sub ->> 'endpoint';
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if v_endpoint is null or char_length(v_endpoint) > 1000
     or v_endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
     or (p_sub -> 'keys' ->> 'p256dh') is null or (p_sub -> 'keys' ->> 'auth') is null then
    raise exception 'INVALID_SUBSCRIPTION';
  end if;
  insert into public.push_tokens (token, user_id, platform, lang, notify_coach, notify_messages, web_sub, updated_at)
  values (v_endpoint, auth.uid(), 'web', coalesce(nullif(p_lang, ''), 'cs'), p_coach, p_messages,
          jsonb_build_object('endpoint', v_endpoint, 'keys', jsonb_build_object(
            'p256dh', p_sub -> 'keys' ->> 'p256dh', 'auth', p_sub -> 'keys' ->> 'auth')),
          now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = 'web', lang = excluded.lang, notify_coach = excluded.notify_coach,
        notify_messages = excluded.notify_messages, web_sub = excluded.web_sub, updated_at = now();
end $$;

-- ===================================================================== moderace
-- Vítěz uzavřeného měsíce se přepočítá, když se jeho video skryje nebo když se vrátí video s lepším výsledkem.
create or replace function public.challenge_videos_winner_sync() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  w record;
begin
  if new.month >= public.current_challenge_month() then
    return null;
  end if;
  select mw.video_id, mw.likes, v.created_at into w
    from public.monthly_winners mw left join public.challenge_videos v on v.id = mw.video_id where mw.month = new.month;
  if (new.hidden and w.video_id = new.id)
     or (not new.hidden and (w.likes is null or new.likes_count > w.likes
                             or (new.likes_count = w.likes and new.created_at < w.created_at))) then
    delete from public.monthly_winners where month = new.month;
    perform public.finalize_challenge_month(new.month);
  end if;
  return null;
end $$;
drop trigger if exists challenge_videos_winner_sync on public.challenge_videos;
create trigger challenge_videos_winner_sync after update of hidden on public.challenge_videos
  for each row when (old.hidden is distinct from new.hidden) execute function public.challenge_videos_winner_sync();

-- Skrytí po 5 nahlášeních je dočasné: autor se to hned dozví a může se ohradit (DSA čl. 17 a 20).
create or replace function public.video_reports_after_insert() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v public.challenge_videos%rowtype;
begin
  update public.challenge_videos set reports_count = reports_count + 1 where id = new.video_id returning * into v;
  if not v.hidden and v.reports_count >= 5 then
    update public.challenge_videos set hidden = true, hidden_reason = 'reports' where id = v.id;
    insert into public.moderation_notices (user_id, kind, video_id) values (v.user_id, 'content_hidden', v.id);
  end if;
  insert into public.content_reports (reporter_id, kind, video_id, reason)
  values (new.reporter_id, 'video', new.video_id, new.reason);
  return null;
end $$;

create or replace function public.admin_resolve_report(p_report uuid, p_action text, p_reason text default null) returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.content_reports%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_owner uuid;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  select * into r from public.content_reports where id = p_report for update;
  if r.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if p_action not in ('dismiss', 'remove', 'ban') then
    raise exception 'INVALID_ACTION';
  end if;

  if p_action = 'dismiss' and r.video_id is not null then
    -- neoprávněně nahlášené video se vrátí a počítadlo začne znovu
    update public.challenge_videos set reports_count = 0 where id = r.video_id;
    update public.challenge_videos set hidden = false, hidden_reason = null
     where id = r.video_id and hidden and hidden_reason = 'reports'
    returning user_id into v_owner;
    if v_owner is not null then
      insert into public.moderation_notices (user_id, kind, reason, video_id) values (v_owner, 'content_restored', v_reason, r.video_id);
    end if;
  end if;

  if p_action in ('remove', 'ban') then
    if r.kind = 'message' and r.message_id is not null then
      delete from public.messages where id = r.message_id;
    elsif r.kind = 'video' and r.video_id is not null then
      update public.challenge_videos set hidden = true, hidden_reason = 'admin' where id = r.video_id;
    elsif r.kind = 'user' and r.target_user_id is not null then
      -- nevhodný profil: smaže se foto a motto
      update public.profiles set avatar_url = null, motto = null where id = r.target_user_id;
    end if;
    if r.target_user_id is not null then
      insert into public.moderation_notices (user_id, kind, reason, video_id)
      values (r.target_user_id, 'content_removed', v_reason, r.video_id);
    end if;
  end if;

  if p_action = 'ban' and r.target_user_id is not null then
    update public.profiles set banned_at = now(), ban_reason = v_reason where id = r.target_user_id;
    update public.challenge_videos set hidden = true, hidden_reason = 'ban' where user_id = r.target_user_id and not hidden;
    insert into public.moderation_notices (user_id, kind, reason)
    values (r.target_user_id, 'banned', v_reason);
  end if;

  -- vyřiď i ostatní otevřená nahlášení téhož obsahu
  update public.content_reports
     set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
         resolution = coalesce(v_reason, p_action),
         handled_by = auth.uid(),
         handled_at = now()
   where status = 'open'
     and (id = r.id
       or (r.kind = 'message' and message_id = r.message_id)
       or (r.kind = 'video' and video_id = r.video_id)
       or (r.kind = 'user' and kind = 'user' and target_user_id = r.target_user_id)
       or (p_action = 'ban' and target_user_id = r.target_user_id));
end $$;

create or replace function public.admin_remove_video(p_video uuid, p_reason text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v public.challenge_videos%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if v_reason is null then
    raise exception 'REASON_REQUIRED';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'REASON_TOO_LONG';
  end if;
  select * into v from public.challenge_videos where id = p_video for update;
  if v.id is null then
    raise exception 'NOT_FOUND';
  end if;

  update public.challenge_videos set hidden = true, hidden_reason = 'admin' where id = v.id;

  insert into public.moderation_notices (user_id, kind, reason, video_id)
  values (v.user_id, 'content_removed', v_reason, v.id);

  -- záznam o zásahu + uzavření případných otevřených nahlášení téhož videa
  insert into public.content_reports (reporter_id, kind, target_user_id, video_id, reason, status, resolution, handled_by, handled_at)
  values (auth.uid(), 'video', v.user_id, v.id, 'Zásah správce', 'actioned', v_reason, auth.uid(), now());
  update public.content_reports
     set status = 'actioned', resolution = v_reason, handled_by = auth.uid(), handled_at = now()
   where status = 'open' and video_id = v.id;
end $$;

-- Odblokování vrátí jen videa skrytá kvůli blokaci, ne ta odstraněná z jiného důvodu.
create or replace function public.lift_ban(p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set banned_at = null, ban_reason = null where id = p_user;
  update public.challenge_videos set hidden = false, hidden_reason = null where user_id = p_user and hidden and hidden_reason = 'ban';
end $$;

create or replace function public.admin_unban(p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  perform public.lift_ban(p_user);
  insert into public.moderation_notices (user_id, kind) values (p_user, 'unbanned');
end $$;

create or replace function public.admin_resolve_appeal(p_appeal uuid, p_grant boolean, p_decision text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  a public.moderation_appeals%rowtype;
  v_video uuid;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  select * into a from public.moderation_appeals where id = p_appeal for update;
  if a.id is null or a.status <> 'open' then
    raise exception 'NOT_FOUND';
  end if;
  update public.moderation_appeals
     set status = case when p_grant then 'granted' else 'upheld' end,
         decision = nullif(btrim(coalesce(p_decision, '')), ''),
         handled_by = auth.uid(), handled_at = now()
   where id = a.id;
  if p_grant and a.notice_kind = 'banned' then
    perform public.lift_ban(a.user_id);
  elsif p_grant and a.notice_kind in ('content_removed', 'content_hidden') then
    select n.video_id into v_video from public.moderation_notices n where n.id = a.notice_id;
    update public.challenge_videos set hidden = false, hidden_reason = null, reports_count = 0
     where id = v_video and user_id = a.user_id and hidden and hidden_reason in ('admin', 'reports')
       and not exists (select 1 from public.profiles p where p.id = a.user_id and p.banned_at is not null);
  end if;
  insert into public.moderation_notices (user_id, kind, reason, video_id)
  values (a.user_id, case when p_grant then 'appeal_granted' else 'appeal_upheld' end, nullif(btrim(coalesce(p_decision, '')), ''), v_video);
end $$;

drop function if exists public.admin_list_appeals(text);
create function public.admin_list_appeals(p_status text default 'open')
returns table (id uuid, user_id uuid, user_name text, notice_kind text, notice_reason text, body text, status text, decision text,
               created_at timestamptz, user_banned boolean, video_id uuid, video_url text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  return query
  select a.id, a.user_id, btrim(p.first_name || ' ' || p.last_name), a.notice_kind, a.notice_reason, a.body, a.status,
         a.decision, a.created_at, p.banned_at is not null, v.id, v.video_url
    from public.moderation_appeals a join public.profiles p on p.id = a.user_id
    left join public.moderation_notices n on n.id = a.notice_id
    left join public.challenge_videos v on v.id = n.video_id
   where p_status is null or a.status = p_status
   order by a.created_at desc
   limit 200;
end $$;

-- Vlastní video jde smazat i po skončení měsíce. Skryté ne, dokud se řeší (nebo dokud neuplyne doba uchování).
drop policy if exists "users delete own video in current month" on public.challenge_videos;
drop policy if exists "users delete own visible video" on public.challenge_videos;
create policy "users delete own visible video" on public.challenge_videos for delete to authenticated
  using (user_id = (select auth.uid()) and not hidden);

drop policy if exists "users like videos of the running month" on public.video_likes;
create policy "users like videos of the running month" on public.video_likes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and not public.is_banned((select auth.uid()))
    and exists (select 1 from public.challenge_videos v
                 where v.id = video_likes.video_id and v.month = public.current_challenge_month()
                   and v.user_id <> (select auth.uid()) and not v.hidden)
  );

-- ===================================================================== úložiště
-- Bez práva číst vlastní složku nejde soubor ani vypsat, ani smazat (potřebuje to smazání účtu).
drop policy if exists "users list own avatar" on storage.objects;
create policy "users list own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "users list own videos" on storage.objects;
create policy "users list own videos" on storage.objects for select to authenticated
  using (bucket_id = 'challenge-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===================================================================== export a mazání po uplynutí doby
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public, auth
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at)
                  from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'search_text' from public.profiles p where p.id = me),
    'private', (select to_jsonb(pp) - 'parent_token' from public.profile_private pp where pp.user_id = me),
    'last_seen_at', (select pr.last_seen_at from public.presence pr where pr.user_id = me),
    'training', (select t.data from public.user_training t where t.user_id = me),
    'videos', coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at) from public.challenge_videos v where v.user_id = me), '[]'::jsonb),
    'likes', coalesce((select jsonb_agg(jsonb_build_object('video_id', l.video_id, 'created_at', l.created_at)) from public.video_likes l where l.user_id = me), '[]'::jsonb),
    'wins', coalesce((select jsonb_agg(to_jsonb(w)) from public.monthly_winners w where w.user_id = me), '[]'::jsonb),
    'friendships', coalesce((select jsonb_agg(to_jsonb(f)) from public.friendships f where me in (f.requester_id, f.addressee_id)), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.messages m where me in (m.sender_id, m.recipient_id)), '[]'::jsonb),
    'blocked_users', coalesce((select jsonb_agg(jsonb_build_object('user_id', b.blocked_id, 'created_at', b.created_at)) from public.user_blocks b where b.blocker_id = me), '[]'::jsonb),
    'reports_filed', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'reason', r.reason, 'status', r.status, 'created_at', r.created_at)) from public.content_reports r where r.reporter_id = me), '[]'::jsonb),
    'moderation_notices', coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at) from public.moderation_notices n where n.user_id = me), '[]'::jsonb),
    'moderation_appeals', coalesce((select jsonb_agg(to_jsonb(a) - 'handled_by' order by a.created_at) from public.moderation_appeals a where a.user_id = me), '[]'::jsonb),
    'coach_links', coalesce((select jsonb_agg(to_jsonb(c)) from public.coach_links c where me in (c.coach_id, c.athlete_id)), '[]'::jsonb),
    'coach_groups', coalesce((select jsonb_agg(to_jsonb(g)) from public.coach_groups g where g.coach_id = me), '[]'::jsonb),
    'assigned_plans', coalesce((select jsonb_agg(to_jsonb(a)) from public.assigned_plans a where me in (a.coach_id, a.athlete_id)), '[]'::jsonb),
    'workout_comments', coalesce((select jsonb_agg(to_jsonb(w) order by w.created_at) from public.workout_comments w where me in (w.athlete_id, w.author_id)), '[]'::jsonb),
    'training_videos', coalesce((select jsonb_agg(to_jsonb(v)) from public.training_videos v where v.athlete_id = me), '[]'::jsonb),
    -- celý token je klíč k posílání oznámení na zařízení, proto jen platforma a nastavení
    'devices', coalesce((select jsonb_agg(jsonb_build_object('platform', d.platform, 'lang', d.lang, 'notify_coach', d.notify_coach,
                                 'notify_messages', d.notify_messages, 'updated_at', d.updated_at)) from public.push_tokens d where d.user_id = me), '[]'::jsonb)
  );
end $$;

create or replace function public.purge_old_reports() returns void
language sql security definer set search_path = public
as $$
  delete from public.content_reports where status <> 'open' and handled_at < now() - interval '1 year';
  delete from public.moderation_notices where created_at < now() - interval '1 year';
  delete from public.moderation_appeals where status <> 'open' and handled_at < now() - interval '1 year';
  delete from public.web_push_outbox where created_at < now() - interval '1 day';
  delete from public.push_tokens where updated_at < now() - interval '1 year';
  delete from public.rate_events where created_at < now() - interval '2 days';
$$;
-- záznamy o běhu naplánovaných úloh jinak rostou bez omezení
select cron.schedule('zvedej-purge-cron-log', '41 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '14 days' $$);

-- ===================================================================== práva rolí
-- Druhá vrstva vedle RLS: každá role dostane u tabulky jen to, co aplikace používá. (public.profiles řeší 20261219020000.)
do $$
declare r record;
begin
  for r in select c.oid::regclass as tbl from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and c.relname <> 'profiles' loop
    execute format('revoke all on table %s from anon, authenticated', r.tbl);
  end loop;
end $$;
revoke all on all sequences in schema public from anon, authenticated;
revoke delete, truncate, references, trigger on public.profiles from authenticated;

grant select on public.clubs, public.monthly_challenges to anon, authenticated;
grant select on public.monthly_winners, public.presence, public.push_tokens, public.moderation_notices, public.moderation_appeals to authenticated;
grant select, insert, update on public.user_training to authenticated;
-- z aplikace se v soukromých údajích mění jen hmotnost, zbytek zapisují funkce registrace a souhlasu
grant select, insert (user_id, bodyweight), update (user_id, bodyweight) on public.profile_private to authenticated;
grant select, delete, insert (user_id, storage_path, video_url, thumbnail_url, caption) on public.challenge_videos to authenticated;
grant select, insert, delete on public.video_likes, public.user_blocks to authenticated;
grant insert on public.video_reports to authenticated;
-- u žádosti o přátelství se z aplikace mění jen stav
grant select, delete, insert (requester_id, addressee_id), update (status) on public.friendships to authenticated;
grant select, insert (sender_id, recipient_id, body, reply_to), update (read_at) on public.messages to authenticated;
grant select (id, reporter_id, kind, target_user_id, message_id, video_id, reason, status, created_at),
      insert (reporter_id, kind, target_user_id, message_id, video_id, reason) on public.content_reports to authenticated;
grant select, delete, insert (coach_id, athlete_id) on public.coach_links to authenticated;
grant select, insert, update, delete on public.coach_groups, public.coach_group_members, public.assigned_plans to authenticated;
grant select, delete, insert (athlete_id, log_id, author_id, body) on public.workout_comments to authenticated;
grant select, insert, delete on public.training_videos to authenticated;

-- nové tabulky a funkce: nepřihlášený nedostane nic samo od sebe
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon;

-- funkce: nepřihlášený jen souhlas rodiče a veřejné údaje, pomocné funkce nikdo z klienta
do $$
declare
  r record;
  v_anon constant text[] := array['confirm_parent_consent', 'parent_consent_info', 'current_challenge_month', 'web_push_public_key'];
  v_internal constant text[] := array['rate_limit', 'lift_ban', 'profile_card', 'parent_consent_mail', 'strip_for_coach', 'strip_bodyweight',
                                      'age_of', 'user_age', 'is_minor', 'min_age', 'consent_age', 'display_name', 'send_push'];
begin
  for r in select p.oid::regprocedure as fn, p.proname, p.prorettype = 'trigger'::regtype as is_trigger from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    if r.is_trigger or r.proname = any (v_internal) then
      execute format('revoke execute on function %s from public, anon, authenticated', r.fn);
    elsif not r.proname = any (v_anon) then
      execute format('revoke execute on function %s from public, anon', r.fn);
    end if;
  end loop;
end $$;
grant execute on function public.is_admin(), public.is_anon(), public.is_restricted(), public.needs_parent(uuid), public.is_banned(uuid),
  public.blocked_me(), public.blocked_pairs(), public.guest_can_watch(uuid), public.can_see_profile(uuid, boolean, boolean),
  public.club_member_counts(), public.user_stats(uuid), public.coach_team(), public.my_coaches(), public.f_unaccent(text),
  public.complete_registration(text, text, date, text, text), public.request_parent_consent(text),
  public.admin_list_appeals(text) to authenticated;
grant execute on function public.confirm_parent_consent(uuid, text, text), public.parent_consent_info(uuid),
  public.current_challenge_month(), public.web_push_public_key() to anon, authenticated;
grant execute on function public.parent_consent_mail(uuid) to service_role;

-- ===================================================================== výkon
-- cizí klíče bez indexu (mazání účtu jinak prochází celé tabulky)
create index if not exists coach_group_members_athlete on public.coach_group_members (athlete_id);
create index if not exists content_reports_reporter on public.content_reports (reporter_id);
create index if not exists content_reports_target on public.content_reports (target_user_id);
create index if not exists content_reports_video on public.content_reports (video_id);
create index if not exists content_reports_message on public.content_reports (message_id);
create index if not exists content_reports_handler on public.content_reports (handled_by);
create index if not exists moderation_appeals_user on public.moderation_appeals (user_id);
create index if not exists moderation_appeals_notice on public.moderation_appeals (notice_id);
create index if not exists moderation_appeals_handler on public.moderation_appeals (handled_by);
create index if not exists moderation_notices_video on public.moderation_notices (video_id);
create index if not exists monthly_winners_user on public.monthly_winners (user_id);
create index if not exists monthly_winners_video on public.monthly_winners (video_id);
create index if not exists video_reports_reporter on public.video_reports (reporter_id);
create index if not exists workout_comments_author on public.workout_comments (author_id);

-- důvod nahlášení videa může být stejně dlouhý jako u profilu a zprávy (aplikace pustí 500 znaků)
alter table public.video_reports drop constraint if exists video_reports_reason_check;
alter table public.video_reports add constraint video_reports_reason_check check (char_length(reason) <= 500);

-- moderation-sync jde volat bez přihlášení (volá ji databáze). Procházet celé úložiště smí nejvýš jednou za
-- zadanou dobu, aby cizí volání nemohla točit náklady. Funkci spustí jen service role.
create table if not exists public.job_runs (name text primary key, ran_at timestamptz not null);
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;
create or replace function public.claim_job(p_name text, p_minutes int) returns boolean
language sql security definer set search_path = public
as $$
  with claimed as (
    insert into public.job_runs as j (name, ran_at) values (p_name, clock_timestamp())
    on conflict (name) do update set ran_at = excluded.ran_at
     where j.ran_at < clock_timestamp() - make_interval(mins => p_minutes)
    returning 1
  )
  select exists (select 1 from claimed)
$$;
revoke all on function public.claim_job(text, int) from public, anon, authenticated;
grant execute on function public.claim_job(text, int) to service_role;

-- soubory v Supabase Storage starší než den, na které už nic neodkazuje: vyměněná profilovka, zrušený účet,
-- nedokončené nahrání. Maže je moderation-sync.
create or replace function public.storage_orphans(p_limit int) returns table (bucket text, path text)
language sql stable security definer set search_path = public
as $$
  select o.bucket_id, o.name
    from storage.objects o
   where o.created_at < now() - interval '1 day'
     and o.name ~ '^[0-9a-f-]{36}/'
     and case
       when o.bucket_id = 'avatars' then not exists (
         select 1 from public.profiles p
          where p.id = split_part(o.name, '/', 1)::uuid
            and right(split_part(p.avatar_url, '?', 1), length(o.name) + 1) = '/' || o.name)
       when o.bucket_id in ('challenge-videos', 'moderated-videos') then not exists (
         select 1 from public.challenge_videos v
          where v.user_id = split_part(o.name, '/', 1)::uuid
            and regexp_replace(v.storage_path, '\.[^.]+$', '') = regexp_replace(o.name, '\.[^.]+$', ''))
       when o.bucket_id = 'training-videos' then not exists (
         select 1 from public.training_videos tv
          where tv.athlete_id = split_part(o.name, '/', 1)::uuid and tv.storage_path = o.name)
       else false
     end
   limit p_limit
$$;
revoke all on function public.storage_orphans(int) from public, anon, authenticated;
grant execute on function public.storage_orphans(int) to service_role;

-- auth.uid() v pravidlech vyhodnotit jednou za dotaz, ne pro každý řádek (doporučení Supabase auth_rls_initplan)
do $$
declare
  r record;
  v_using text;
  v_check text;
begin
  for r in select tablename, policyname, qual, with_check from pg_policies
            where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') ~ 'auth\.uid\(\)'
              and coalesce(qual, '') || coalesce(with_check, '') !~* 'select auth\.uid\(\)' loop
    v_using := replace(r.qual, 'auth.uid()', '(select auth.uid())');
    v_check := replace(r.with_check, 'auth.uid()', '(select auth.uid())');
    execute format('alter policy %I on public.%I', r.policyname, r.tablename)
      || coalesce(' using (' || v_using || ')', '') || coalesce(' with check (' || v_check || ')', '');
  end loop;
end $$;
