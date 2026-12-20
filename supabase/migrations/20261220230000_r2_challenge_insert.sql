-- Videa ve výzvě uložená v Cloudflare R2: trigger dřív vždy přepsal video_url na adresu
-- v Supabase Storage, takže odkaz 'r2:challenge/<uid>/<soubor>' se ztratil a video nešlo přehrát.
-- Odkaz do R2 se teď ponechá, ale jen přesně pro vlastní storage_path (jiný soubor zadat nejde).
create or replace function public.challenge_videos_before_insert()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  v_prefix constant text := 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/challenge-videos/';
  v_r2 constant text := 'r2:challenge/';
  v_thumb text;
begin
  if public.is_banned(new.user_id) then
    raise exception 'BANNED';
  end if;
  if new.storage_path is null
     or new.storage_path !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]{1,120}\.(mp4|mov|webm|m4v)$') then
    raise exception 'INVALID_VIDEO_PATH';
  end if;
  v_thumb := regexp_replace(new.storage_path, '\.[A-Za-z0-9]+$', '') || '.jpg';
  if new.video_url = v_r2 || new.storage_path then
    -- R2: odkaz zůstává, náhled jen ve stejné složce se stejným jménem
    if new.thumbnail_url is distinct from v_r2 || v_thumb then
      new.thumbnail_url := null;
    end if;
  else
    new.video_url := v_prefix || new.storage_path;
    if new.thumbnail_url is not null then
      new.thumbnail_url := v_prefix || v_thumb;
    end if;
  end if;
  new.month := public.current_challenge_month();
  new.likes_count := 0;
  new.reports_count := 0;
  new.hidden := false;
  new.created_at := now();
  return new;
end $function$;

-- video nahrané do R2 před opravou (soubor v Supabase Storage neexistuje, leží v R2)
update public.challenge_videos v
set video_url = 'r2:challenge/' || v.storage_path
where v.video_url like 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/challenge-videos/%'
  and not exists (
    select 1 from storage.objects o where o.bucket_id = 'challenge-videos' and o.name = v.storage_path
  )
  and exists (select 1 from public.r2_uploads u where u.user_id = v.user_id);
