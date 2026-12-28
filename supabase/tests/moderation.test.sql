-- Nahlášení, moderace, odvolání, výsledky výzvy, export a výmaz účtu.
\o /dev/null
select t.logout();
select t.user('autor', '1990-01-01'), t.user('autor2', '1990-01-01'), t.user('mod', '1980-01-01'),
       t.user('r1', '1990-01-01'), t.user('r2', '1990-01-01'), t.user('r3', '1990-01-01'), t.user('r4', '1990-01-01'),
       t.user('r5', '1990-01-01'), t.user('r6', '1990-01-01');
update public.profiles set is_admin = true where id = t.id('mod');
create function t.video(p_key text) returns uuid language sql stable security definer
as $$ select v.id from public.challenge_videos v where v.user_id = t.id(p_key) order by v.month desc limit 1 $$;
create function t.notice(p_key text) returns uuid language sql stable security definer
as $$ select n.id from public.moderation_notices n where n.user_id = t.id(p_key) order by n.created_at desc limit 1 $$;
create function t.report_video(p_reporter text, p_owner text) returns void language plpgsql as $$
begin
  perform t.login(p_reporter);
  insert into public.video_reports (video_id, reporter_id, reason) values (t.video(p_owner), t.id(p_reporter), 'nevhodné');
  perform t.logout();
end $$;
select t.login('autor');
select t.checked('r2:challenge/' || t.id('autor') || '/v1.mp4');
insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('autor'), t.id('autor') || '/v1.mp4', 'r2:challenge/' || t.id('autor') || '/v1.mp4');

-- ---------------------------------------------------------------- automatické skrytí po 5 nahlášeních
select t.report_video('r1', 'autor'), t.report_video('r2', 'autor'), t.report_video('r3', 'autor'), t.report_video('r4', 'autor');
select t.eq('po čtyřech nahlášeních je video vidět', $$select hidden::text from public.challenge_videos where id = t.video('autor')$$, 'false');
select t.report_video('r5', 'autor');
select t.eq('po pátém nahlášení se skryje', $$select hidden::text from public.challenge_videos where id = t.video('autor')$$, 'true');
select t.report_video('r6', 'autor');
select t.eq('autor dostane právě jedno oznámení o skrytí s odkazem na video',
  $$select count(*)::text from public.moderation_notices where user_id = t.id('autor') and kind = 'content_hidden' and video_id = t.video('autor')$$, '1');
select t.login('autor');
select t.denied('skryté video autor nesmaže a nenahraje znovu', $$delete from public.challenge_videos where user_id = t.id('autor')$$);
select t.login('mod');
select t.allowed('správce nahlášení zamítne', $$select public.admin_resolve_report((select id from public.admin_list_reports() where video_id = t.video('autor') limit 1), 'dismiss')$$);
select t.logout();
select t.eq('po zamítnutí je video zpět', $$select hidden::text || reports_count from public.challenge_videos where id = t.video('autor')$$, 'false0');
select t.eq('autor se o obnovení dozví', $$select count(*)::text from public.moderation_notices where user_id = t.id('autor') and kind = 'content_restored'$$, '1');
select t.eq('žádné nahlášení videa nezůstalo otevřené', $$select count(*)::text from public.content_reports where video_id = t.video('autor') and status = 'open'$$, '0');

-- ---------------------------------------------------------------- odstranění a odvolání
select t.login('mod');
select t.denied('odstranění bez důvodu neprojde', $$select public.admin_remove_video(t.video('autor'), ' ')$$, 'REASON_REQUIRED');
select t.allowed('správce video odstraní', $$select public.admin_remove_video(t.video('autor'), 'Nebezpečný pokus')$$);
select t.login('r1');
select t.denied('odstraněné video ostatní nevidí', $$select 1 from public.challenge_videos where id = t.video('autor')$$);
select t.login('autor');
select t.allowed('autor se odvolá', $$select public.file_appeal((select id from public.moderation_notices where kind = 'content_removed'), 'Video bylo v pořádku')$$);
select t.denied('druhé odvolání k témuž neprojde', $$select public.file_appeal((select id from public.moderation_notices where kind = 'content_removed'), 'Znovu')$$, 'ALREADY');
select t.login('r1');
select t.denied('proti cizímu rozhodnutí se neodvolám',
  $$select public.file_appeal((select id from t.cizi_oznameni), 'x')$$);
select t.login('mod');
select t.eq('správce u odvolání vidí, kterého videa se týká', $$select (video_id = t.video('autor'))::text from public.admin_list_appeals()$$, 'true');
select t.allowed('správce odvolání vyhoví', $$select public.admin_resolve_appeal((select id from public.admin_list_appeals()), true, 'Omlouváme se')$$);
select t.logout();
select t.eq('po vyhovění je video zpět', $$select hidden::text from public.challenge_videos where id = t.video('autor')$$, 'false');

-- ---------------------------------------------------------------- zablokování a odblokování
select t.login('r1');
insert into public.content_reports (reporter_id, kind, target_user_id, reason) values (t.id('r1'), 'user', t.id('autor'), 'x');
select t.login('mod');
select t.allowed('správce účet zablokuje', $$select public.admin_resolve_report((select id from public.admin_list_reports() where target_user_id = t.id('autor') limit 1), 'ban', 'Podvody')$$);
select t.logout();
select t.eq('videa zablokovaného jsou skrytá', $$select count(*)::text from public.challenge_videos where user_id = t.id('autor') and not hidden$$, '0');
select t.login('autor2');
select t.checked('r2:challenge/' || t.id('autor2') || '/v1.mp4');
insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('autor2'), t.id('autor2') || '/v1.mp4', 'r2:challenge/' || t.id('autor2') || '/v1.mp4');
select t.login('autor');
select t.denied('zablokovaný nedá like', $$insert into public.video_likes (video_id, user_id) values (t.video('autor2'), t.id('autor'))$$);
select t.denied('zablokovaný nepíše zprávy', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('autor'), t.id('r1'), 'x')$$, 'BANNED');
select t.login('mod');
select t.allowed('správce účet odblokuje', $$select public.admin_unban(t.id('autor'))$$);
select t.logout();
select t.eq('po odblokování jsou videa zpět', $$select hidden::text from public.challenge_videos where id = t.video('autor')$$, 'false');
select t.login('mod');
select t.allowed('video odstraněné správcem', $$select public.admin_remove_video(t.video('autor'), 'Porušení pravidel')$$);
select t.logout();
update public.profiles set banned_at = now() where id = t.id('autor');
select t.login('mod');
select t.allowed('odblokování podruhé', $$select public.admin_unban(t.id('autor'))$$);
select t.logout();
select t.eq('odblokování nevrátí video odstraněné z jiného důvodu', $$select hidden::text from public.challenge_videos where id = t.video('autor')$$, 'true');

-- ---------------------------------------------------------------- výsledky výzvy
alter table public.challenge_videos disable trigger challenge_videos_before_insert, disable trigger challenge_videos_checked;
insert into public.challenge_videos (user_id, month, storage_path, video_url, likes_count, created_at) values
  (t.id('r1'), '2026-01-01', 'x/1.mp4', 'r2:1', 7, '2026-01-10'), (t.id('r2'), '2026-01-01', 'x/2.mp4', 'r2:2', 7, '2026-01-05'),
  (t.id('r3'), '2026-01-01', 'x/3.mp4', 'r2:3', 3, '2026-01-01'), (t.id('r4'), '2026-01-01', 'x/4.mp4', 'r2:4', 99, '2026-01-02');
alter table public.challenge_videos enable trigger challenge_videos_before_insert, enable trigger challenge_videos_checked;
update public.challenge_videos set hidden = true where user_id = t.id('r4') and month = '2026-01-01';
select public.finalize_challenge_month('2026-01-01'), public.finalize_challenge_month('2026-01-01');
create function t.winner() returns text language sql stable security definer as $$
  select string_agg((select key from t.ids where id = w.user_id), ',') from public.monthly_winners w where month = '2026-01-01' $$;
select t.eq('při shodě vyhrává dřív nahrané, skryté se nepočítá', 'select t.winner()', 'r2');
select t.denied('běžící měsíc nejde uzavřít', 'select public.finalize_challenge_month(public.current_challenge_month())', 'still running');
update public.challenge_videos set hidden = true where user_id = t.id('r2') and month = '2026-01-01';
select t.eq('odstraněný vítěz přepustí místo dalšímu', 'select t.winner()', 'r1');
update public.challenge_videos set hidden = false where user_id = t.id('r2') and month = '2026-01-01';
select t.eq('po obnovení videa platí původní pořadí', 'select t.winner()', 'r2');
select t.login('r3');
select t.allowed('vlastní starší video jde smazat', $$delete from public.challenge_videos where user_id = t.id('r3') and month = '2026-01-01'$$);
select t.denied('druhé video ve stejném měsíci nenahraju', $q$do $$ begin
  for i in 1..2 loop
    perform t.checked('r2:challenge/' || t.id('r3') || '/v' || i || '.mp4');
    insert into public.challenge_videos (user_id, storage_path, video_url)
      values (t.id('r3'), t.id('r3') || '/v' || i || '.mp4', 'r2:challenge/' || t.id('r3') || '/v' || i || '.mp4');
  end loop; end $$ $q$, 'duplicate key');
select t.denied('video do minulého měsíce nenahraju', $$insert into public.challenge_videos (user_id, month, storage_path, video_url) values (t.id('r3'), '2026-01-01', t.id('r3') || '/v9.mp4', 'x')$$);

-- ---------------------------------------------------------------- export a výmaz
select t.login('autor');
select public.register_push_token('ExponentPushToken[test]', 'ios', 'cs', true, true), public.touch_presence();
select t.eq('export obsahuje i odvolání, zařízení a poslední aktivitu',
  $$select (jsonb_array_length(e -> 'moderation_appeals') > 0 and jsonb_array_length(e -> 'devices') = 1 and e ? 'last_seen_at'
        and jsonb_array_length(e -> 'moderation_notices') > 0 and e -> 'private' ? 'birth_date')::text from public.export_my_data() e$$, 'true');
select t.eq('export neobsahuje úplný token zařízení', $$select (public.export_my_data()::text like '%ExponentPushToken[test]%')::text$$, 'false');
select t.eq('export neobsahuje jiného uživatele',  $$select (public.export_my_data()::text like '%r3@example.test%')::text$$, 'false');
select t.login('autor', p_password_ago => '1 minute');
select t.allowed('účet smažu', 'select public.delete_my_account()');
select t.logout();
create function t.traces(p_id uuid) returns text language plpgsql security definer as $$
declare r record; n bigint; out text := '';
begin
  for r in select table_name, column_name from information_schema.columns c join information_schema.tables tb using (table_schema, table_name)
            where table_schema = 'public' and data_type = 'uuid' and table_type = 'BASE TABLE' loop
    execute format('select count(*) from public.%I where %I = $1', r.table_name, r.column_name) into n using p_id;
    if n > 0 then out := out || r.table_name || '.' || r.column_name || ' '; end if;
  end loop;
  return out;
end $$;
select t.eq('po smazání účtu nezůstane v žádné tabulce jeho id', $$select t.traces(t.id('autor'))$$, '');
select t.eq('po smazání účtu zmizí i přihlášení', $$select count(*)::text from auth.users where id = t.id('autor')$$, '0');

-- ---------------------------------------------------------------- mazání po uplynutí doby
insert into public.moderation_appeals (user_id, body, status, handled_at) values (t.id('r1'), 'staré odvolání', 'upheld', now() - interval '13 months'), (t.id('r1'), 'nové odvolání', 'upheld', now());
insert into public.web_push_outbox (endpoint, sub, payload, created_at) values ('x', '{}', '{}', now() - interval '3 days');
select public.purge_old_reports();
select t.eq('stará odvolání se mažou po roce', $$select string_agg(body, ',') from public.moderation_appeals where user_id = t.id('r1')$$, 'nové odvolání');
select t.eq('neodeslaná oznámení se nehromadí', $$select count(*)::text from public.web_push_outbox where endpoint = 'x'$$, '0');
select t.user('stary_host', null, true);
update auth.users set created_at = now() - interval '91 days' where id = t.id('stary_host');
select public.purge_stale_guests();
select t.eq('nepoužívaný host se po 90 dnech smaže', $$select count(*)::text from auth.users where id = t.id('stary_host')$$, '0');

-- ---------------------------------------------------------------- úložiště
insert into storage.buckets (id, name) values ('avatars', 'avatars') on conflict do nothing;
insert into storage.objects (bucket_id, name, owner) values ('avatars', t.id('r1') || '/a.jpg', t.id('r1')), ('avatars', t.id('r2') || '/a.jpg', t.id('r2')),
  ('training-videos', t.id('r1') || '/t.mp4', t.id('r1'));
select t.login('r1');
select t.eq('ve výpisu fotek vidím jen své soubory (jinak je při smazání účtu nejde uklidit)', $$select count(*)::text from storage.objects where bucket_id = 'avatars'$$, '1');
select t.allowed('svou fotku smažu', $$delete from storage.objects where bucket_id = 'avatars' and name like t.id('r1') || '/%'$$);
select t.denied('cizí fotku nesmažu', $$delete from storage.objects where bucket_id = 'avatars' and name like t.id('r2') || '/%'$$);
select t.denied('do cizí složky nenahraju', $$insert into storage.objects (bucket_id, name, owner) values ('avatars', t.id('r2') || '/x.jpg', t.id('r1'))$$);
select t.login('r2');
select t.denied('cizí tréninkové video nevidím', $$select 1 from storage.objects where bucket_id = 'training-videos'$$);
select t.logout();
\o

-- ---------------------------------------------------------------- délka důvodu a brzda úklidu
select t.login('r1');
select t.allowed('důvod nahlášení může mít 500 znaků jako v aplikaci',
  $$insert into public.video_reports (video_id, reporter_id, reason) values (t.video('autor2'), t.id('r1'), repeat('ž', 500))$$);
select t.login('r2');
select t.denied('delší důvod databáze odmítne',
  $$insert into public.video_reports (video_id, reporter_id, reason) values (t.video('autor2'), t.id('r2'), repeat('ž', 501))$$);
select t.denied('brzdu úklidu uživatel spustit nemůže', $$select public.claim_job('r2_sweep', 50)$$, 'permission denied');
select t.logout();
select t.eq('první úklid projde, druhý hned po něm ne',
  $$select public.claim_job('sweep_test', 50)::text || ',' || public.claim_job('sweep_test', 50)::text$$, 'true,false');
select t.eq('po uplynutí doby úklid zase projde',
  $$with x as (update public.job_runs set ran_at = now() - interval '51 minutes' where name = 'sweep_test' returning 1)
    select count(*)::text from x$$, '1');
select t.eq('po hodině se úklid pustí znovu', $$select public.claim_job('sweep_test', 50)::text$$, 'true');

-- ---------------------------------------------------------------- osiřelé soubory v úložišti (starší fotky, smazané účty)
create function t.file(p_bucket text, p_name text, p_age interval default '2 days') returns void language sql as
$$ insert into storage.objects (bucket_id, name, created_at) values (p_bucket, p_name, now() - p_age) $$;
delete from storage.objects;
update public.profiles set avatar_url = 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/avatars/' || t.id('r1') || '/avatar-2.jpg'
 where id = t.id('r1');
select t.file('avatars', t.id('r1') || '/avatar-2.jpg'),
       t.file('avatars', t.id('r1') || '/avatar-1.jpg'),
       t.file('avatars', t.id('r1') || '/avatar-3.jpg', '1 hour'),
       t.file('avatars', gen_random_uuid() || '/avatar-9.jpg'),
       t.file('challenge-videos', t.id('autor2') || '/v1.mp4'),
       t.file('challenge-videos', t.id('autor2') || '/v1.jpg'),
       t.file('challenge-videos', t.id('autor2') || '/v0.mp4');
select t.eq('úklid najde jen starou fotku, soubor smazaného účtu a video bez záznamu',
  $$select string_agg(bucket || ':' || regexp_replace(path, '^[^/]+/', ''), ',' order by path like '%avatar%' desc, path like '%-1.jpg' desc)
      from public.storage_orphans(100)$$, 'avatars:avatar-1.jpg,avatars:avatar-9.jpg,challenge-videos:v0.mp4');
select t.login('r1');
select t.denied('seznam osiřelých souborů uživatel nedostane', $$select * from public.storage_orphans(10)$$, 'permission denied');
select t.logout();

-- ---------------------------------------------------------------- úklid videí občas trvá déle než 5 s, databáze na něj musí počkat
truncate net.sent;
do $$ begin execute (select command from cron.job where jobname = 'zvedej-moderation-sync'); end $$;
select t.eq('hodinový úklid videí má na odpověď 30 sekund',
  $$select string_agg(timeout_milliseconds::text, ',') from net.sent where url like '%/moderation-sync'$$, '30000');
truncate net.sent;
update public.challenge_videos set hidden = not hidden where id = t.video('autor2');
select t.eq('přesun skrytého videa má na odpověď 30 sekund',
  $$select string_agg(timeout_milliseconds::text, ',') from net.sent where url like '%/moderation-sync'$$, '30000');
update public.challenge_videos set hidden = not hidden where id = t.video('autor2');
