-- Filtr nevhodných slov ve veřejných textech (App Store 1.2: „metoda, jak zabránit zveřejnění nevhodného obsahu“).
-- Hlídá popisek videa a motto. Soukromé zprávy nečte. Jména nechává být, některá příjmení se se sprostým slovem shodují.
-- Seznam doplňuje správce v Supabase (Table editor → blocked_terms). Hvězdička na konci = slovo i všechny jeho tvary.

create table public.blocked_terms (
  term text primary key check (term ~ '^[a-z0-9]{3,40}\*?$')
);
alter table public.blocked_terms enable row level security;
revoke all on public.blocked_terms from public, anon, authenticated;
comment on table public.blocked_terms is 'Slova malými písmeny bez háčků a čárek; * na konci = i s koncovkami.';

insert into public.blocked_terms (term) values
  ('kurv*'), ('kunda'), ('kundy'), ('kokot*'), ('picus*'), ('zmrd*'), ('buzerant*'), ('buzna'), ('buzny'), ('teplous*'),
  ('mrdat'), ('mrdka*'), ('zmrdi'), ('jebat'), ('jebnut*'), ('vyjeban*'), ('zajeban*'), ('skurven*'), ('curak*'), ('hajzl*'),
  ('negr'), ('negri'), ('negru'), ('cigos*'), ('nigger*'), ('faggot*'), ('fuck*'), ('motherfuck*'), ('porno*'),
  ('siegheil'), ('heilhitler');

create function public.text_allowed(p_text text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1
      from public.blocked_terms b,
           regexp_split_to_table(
             translate(lower(coalesce(p_text, '')), 'áäčďéěíľĺňóôöřŕšťúůüýž', 'aacdeeillnooorrstuuuyz'), '[^a-z0-9]+') w
     where case when right(b.term, 1) = '*' then starts_with(w, rtrim(b.term, '*')) else w = b.term end)
$$;
revoke all on function public.text_allowed(text) from public, anon;
grant execute on function public.text_allowed(text) to authenticated, service_role;

create function public.check_public_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_new text := to_jsonb(new) ->> tg_argv[0];
begin
  if v_new is not null
     and (tg_op = 'INSERT' or v_new is distinct from (to_jsonb(old) ->> tg_argv[0]))
     and not public.text_allowed(v_new) then
    raise exception 'TEXT_NOT_ALLOWED';
  end if;
  return new;
end $$;
revoke all on function public.check_public_text() from public, anon, authenticated;

create trigger profiles_motto_text before insert or update of motto on public.profiles
  for each row execute function public.check_public_text('motto');
create trigger challenge_videos_caption_text before insert or update of caption on public.challenge_videos
  for each row execute function public.check_public_text('caption');
