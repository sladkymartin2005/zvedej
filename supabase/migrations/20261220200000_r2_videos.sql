-- =====================================================================
--  Videa v Cloudflare R2 (místo Supabase Storage)
--  Nové video ve výzvě má video_url / thumbnail_url ve tvaru 'r2:challenge/<user_id>/<soubor>',
--  nové video pro trenéra má in_r2 = true (soubor 'training/<storage_path>').
--  Starší videa zůstávají v Supabase Storage a přehrávají se jako dřív.
--  Nahrání i přehrání podepisuje Edge Function r2-video, úklid dělá moderation-sync.
-- =====================================================================

alter table public.training_videos add column if not exists in_r2 boolean not null default false;

-- evidence vydaných adres pro nahrání do R2 (pro denní limit; Storage se počítá zvlášť)
create table if not exists public.r2_uploads (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists r2_uploads_user on public.r2_uploads (user_id, created_at desc);
alter table public.r2_uploads enable row level security;  -- žádná politika: jen přes funkci níže
revoke all on public.r2_uploads from anon, authenticated;
grant all on public.r2_uploads to service_role;

-- Smí uživatel nahrát video? null = ano (a nahrání se započítá), jinak důvod.
-- Stejná pravidla jako u Supabase Storage: omezený účet ne, zablokovaný ne, nejvýš 20 videí za 24 h.
create or replace function public.r2_upload_check()
returns text language plpgsql security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'unauthorized'; end if;
  if public.is_restricted() then return 'restricted'; end if;
  if public.is_banned(me) then return 'BANNED'; end if;
  if (select count(*) from public.r2_uploads where user_id = me and created_at > now() - interval '1 day')
     + public.recent_video_uploads() >= 20 then
    return 'quota';
  end if;
  insert into public.r2_uploads (user_id) values (me);
  delete from public.r2_uploads where created_at < now() - interval '2 days';
  return null;
end $$;
revoke execute on function public.r2_upload_check() from public, anon;
grant execute on function public.r2_upload_check() to authenticated;
