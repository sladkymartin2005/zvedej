-- Pomůcky pro testy oprávnění. Každá kontrola se zapíše do t.results, souhrn dělá zz_summary.test.sql.
create schema t;
grant usage on schema t to public;
create table t.results (id bigserial primary key, ok boolean not null, name text not null, detail text);
create table t.ids (key text primary key, id uuid not null);
grant select on t.ids to public;

create function t.report(p_ok boolean, p_name text, p_detail text default null) returns void
language sql security definer as $$ insert into t.results (ok, name, detail) values (coalesce(p_ok, false), p_name, p_detail) $$;

create function t.id(p_key text) returns uuid language sql stable as $$ select id from t.ids where key = p_key $$;

-- nový vymyšlený účet (stejná cesta jako skutečná registrace: trigger nad auth.users)
create function t.user(p_key text, p_birth date, p_anon boolean default false, p_meta jsonb default '{}') returns uuid
language plpgsql security definer as $$
declare v uuid;
begin
  insert into auth.users (email, raw_user_meta_data)
  values (case when not p_anon then p_key || '@example.test' end,
          jsonb_strip_nulls(jsonb_build_object('first_name', p_key, 'last_name', 'Testovací', 'birth_date', p_birth, 'country', 'CZ',
                             'terms_accepted_at', now())) || p_meta)
  returning id into v;
  -- hosté z doby, kdy šlo začít bez registrace: nový už nevznikne, staré účty tu ale zůstaly
  if p_anon then
    update auth.users set is_anonymous = true where id = v;
  end if;
  insert into t.ids values (p_key, v);
  return v;
end $$;

-- přihlášení: další příkazy běží s právy tohoto účtu
create function t.login(p_key text, p_aal text default 'aal1', p_password_ago interval default null) returns void language plpgsql as $$
declare v uuid := t.id(p_key); v_anon boolean;
begin
  perform set_config('role', 'none', false);
  select is_anonymous into v_anon from auth.users where id = v;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v, 'role', 'authenticated', 'is_anonymous', v_anon, 'aal', p_aal,
      'amr', case when p_password_ago is null then '[]'::json
             else json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now() - p_password_ago)::bigint)) end)::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
-- funkce r2-video ověřila, že nahraný soubor je video
create function t.checked(p_ref text) returns void language sql security definer
as $$ insert into public.checked_uploads (ref, user_id) values (p_ref, split_part(p_ref, '/', 2)::uuid) on conflict do nothing $$;
-- nepřihlášený návštěvník
create function t.visitor() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', false);
  perform set_config('role', 'anon', false);
end $$;
-- zpět ke správě databáze (příprava dat)
create function t.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', false);
  perform set_config('request.jwt.claims', '', false);
end $$;

-- výsledek dotazu se rovná očekávané hodnotě
create function t.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare v text;
begin
  execute p_sql into v;
  perform t.report(v is not distinct from p_expected, p_name, format('čekáno %s, vrátilo se %s', p_expected, v));
exception when others then
  perform t.report(false, p_name, sqlerrm);
end $$;
-- příkaz projde a změní aspoň jeden řádek
create function t.allowed(p_name text, p_sql text) returns void language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  perform t.report(n > 0, p_name, n || ' řádků');
exception when others then
  perform t.report(false, p_name, sqlerrm);
end $$;
-- příkaz skončí chybou, nebo nezmění ani nevrátí jediný řádek
create function t.denied(p_name text, p_sql text, p_error text default null) returns void language plpgsql as $$
declare n bigint;
begin
  begin
    execute p_sql;
    get diagnostics n = row_count;
    if n > 0 then raise exception 'PROSLO'; end if;
  exception when others then
    if sqlerrm = 'PROSLO' then
      perform t.report(false, p_name, 'operace prošla');
      return;
    end if;
    perform t.report(p_error is null or sqlerrm like '%' || p_error || '%', p_name, sqlerrm);
    return;
  end;
  perform t.report(p_error is null, p_name, 'žádný řádek, čekána chyba ' || coalesce(p_error, ''));
end $$;
