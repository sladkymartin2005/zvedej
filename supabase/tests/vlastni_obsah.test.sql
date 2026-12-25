-- Migrace 20261229100000_vlastni_obsah: smazání vlastní zprávy, úprava popisku a deník bez stop pro trenéra.
\o /dev/null
select t.logout();
select t.user('pisar', '1995-01-01'), t.user('ctenar', '1995-01-01'), t.user('cizinec', '1995-01-01'), t.user('kouc', '1985-01-01');
insert into public.friendships (requester_id, addressee_id, status) values (t.id('pisar'), t.id('ctenar'), 'accepted');

-- ---------------------------------------------------------------- vlastní zpráva jde smazat
insert into public.messages (id, sender_id, recipient_id, body) values
  ('bbbbbbbb-0000-4000-8000-000000000001', t.id('pisar'), t.id('ctenar'), 'překlep'),
  ('bbbbbbbb-0000-4000-8000-000000000002', t.id('pisar'), t.id('ctenar'), 'něco nevhodného');
insert into public.messages (id, sender_id, recipient_id, body, reply_to) values
  ('bbbbbbbb-0000-4000-8000-000000000003', t.id('ctenar'), t.id('pisar'), 'odpověď', 'bbbbbbbb-0000-4000-8000-000000000001');
select t.login('ctenar');
select t.denied('cizí zprávu nesmažu, ani když jsem ji dostal', $$delete from public.messages where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$);
insert into public.content_reports (reporter_id, kind, message_id, reason)
  values (t.id('ctenar'), 'message', 'bbbbbbbb-0000-4000-8000-000000000002', 'harassment');
select t.login('cizinec');
select t.denied('cizí člověk zprávu nesmaže', $$delete from public.messages where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$);
select t.login('pisar');
select t.allowed('vlastní zprávu smažu, i když na ni někdo odpověděl', $$delete from public.messages where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$);
select t.allowed('smažu i nahlášenou zprávu', $$delete from public.messages where id = 'bbbbbbbb-0000-4000-8000-000000000002'$$);
select t.logout();
select t.eq('odpověď druhého zůstala, jen bez odkazu', $$select body || coalesce(reply_to::text, ' bez odkazu') from public.messages where id = 'bbbbbbbb-0000-4000-8000-000000000003'$$, 'odpověď bez odkazu');
select t.eq('správce má text nahlášené zprávy dál', $$select snapshot from public.content_reports where reporter_id = t.id('ctenar')$$, 'něco nevhodného');

-- ---------------------------------------------------------------- popisek vlastního videa
insert into public.challenge_videos (id, user_id, storage_path, video_url, caption) values
  ('cccccccc-0000-4000-8000-000000000001', t.id('pisar'), t.id('pisar') || '/v.mp4', 'https://example.test/v.mp4', 'Tr 80');
select t.login('pisar');
select t.allowed('popisek svého videa opravím', $$update public.challenge_videos set caption = 'Trh 80' where id = 'cccccccc-0000-4000-8000-000000000001'$$);
select t.denied('na popisek platí stejný filtr slov', $$update public.challenge_videos set caption = 'zakazaneslovo' where id = 'cccccccc-0000-4000-8000-000000000001'$$, 'TEXT_NOT_ALLOWED');
select t.denied('nic jiného u videa nezměním', $$update public.challenge_videos set likes_count = 99 where id = 'cccccccc-0000-4000-8000-000000000001'$$, 'permission denied');
select t.login('ctenar');
select t.denied('cizí popisek neupravím', $$update public.challenge_videos set caption = 'x' where id = 'cccccccc-0000-4000-8000-000000000001'$$);
select t.logout();
update public.challenge_videos set hidden = true where id = 'cccccccc-0000-4000-8000-000000000001';
select t.login('pisar');
select t.denied('popisek skrytého videa do rozhodnutí neměním', $$update public.challenge_videos set caption = 'x' where id = 'cccccccc-0000-4000-8000-000000000001'$$);
select t.logout();

-- ---------------------------------------------------------------- trenér nepozná ani to, že byl den deníku smazaný
insert into public.user_training (user_id, data) values (t.id('pisar'),
  '{"logs": [], "wellness": [], "stamps": {"max:snatch": "2026-12-01", "well:2026-12-02": "2026-12-03"}}');
insert into public.coach_links (coach_id, athlete_id, status) values (t.id('kouc'), t.id('pisar'), 'accepted');
select t.login('kouc');
select t.eq('trenér bez souhlasu nevidí stopu po smazaném dni', $$select (public.coach_athlete_training(t.id('pisar')) -> 'stamps')::text$$, '{"max:snatch": "2026-12-01"}');
select t.logout();
delete from public.challenge_videos where id = 'cccccccc-0000-4000-8000-000000000001';
\o
