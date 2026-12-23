-- Migrace 20261225100000_followups: zprávy, oznámení bez textu, „píše…“, smazání účtu a kontrola videí.
select t.user('fa', '1995-01-01'), t.user('fb', '1995-01-01'), t.user('fc', '1995-01-01'), t.user('fhost', null, true);
insert into public.friendships (requester_id, addressee_id, status) values (t.id('fa'), t.id('fb'), 'accepted');

-- ---------------------------------------------------------------- zpráva se neuloží dvakrát
select t.login('fa');
select t.allowed('zprávu pošlu s označením z telefonu',
  $$insert into public.messages (id, sender_id, recipient_id, body) values ('aaaaaaaa-0000-4000-8000-000000000001', t.id('fa'), t.id('fb'), 'Tajný text')$$);
select t.denied('stejná zpráva podruhé neprojde',
  $$insert into public.messages (id, sender_id, recipient_id, body) values ('aaaaaaaa-0000-4000-8000-000000000001', t.id('fa'), t.id('fb'), 'Tajný text')$$, 'duplicate key');
select t.denied('čas zprávy si dál nevymyslím',
  $$insert into public.messages (sender_id, recipient_id, body, created_at) values (t.id('fa'), t.id('fb'), 'x', '2020-01-01')$$, 'permission denied');

-- ---------------------------------------------------------------- oznámení bez textu
select t.login('fb');
select public.register_push_token('ExponentPushToken[fb1]', 'ios', 'cs', true, true, true),
       public.register_push_token('ExponentPushToken[fb2]', 'android', 'en', true, true, false),
       public.register_web_push('{"endpoint":"https://web.push.apple.com/fb","keys":{"p256dh":"x","auth":"y"}}', 'sk', true, true, true);
select t.login('fa');
insert into public.messages (sender_id, recipient_id, body) values (t.id('fa'), t.id('fb'), 'Tajný text');
select t.logout();
select t.eq('zařízení se skrytým textem dostane jen „Nová zpráva“, druhé text',
  $$select string_agg(m ->> 'to' || '=' || (m ->> 'body'), ',' order by m ->> 'to') from (select body from net.sent where url like '%exp.host%' order by id desc limit 1) s, jsonb_array_elements(s.body) m$$,
  'ExponentPushToken[fb1]=Nová zpráva,ExponentPushToken[fb2]=Tajný text');
select t.eq('totéž ve webové aplikaci', $$select payload ->> 'body' from public.web_push_outbox where endpoint like '%/fb' order by id desc limit 1$$, 'Nová správa');
select t.eq('skrytá věta se do dat oznámení nepřidává',
  $$select count(*)::text from net.sent where url like '%exp.host%' and body::text like '%"hidden"%'$$, '0');
select t.login('fb');
select public.register_push_token('ExponentPushToken[fb1]', 'ios', 'cs', true, true, false);
select t.eq('volbu jde vrátit', $$select hide_text::text from public.push_tokens where token = 'ExponentPushToken[fb1]'$$, 'false');

-- ---------------------------------------------------------------- „píše…“
select t.logout();
insert into realtime.messages (topic, extension) values ('x', 'broadcast');
select set_config('realtime.topic', 'typing:' || t.id('fa') || ':' || t.id('fb'), false);
select t.login('fa');
select t.allowed('účastník signál slyší', 'select 1 from realtime.messages');
select t.allowed('účastník signál posílá', $$insert into realtime.messages (topic, extension) values ('x', 'broadcast')$$);
select t.login('fc');
select t.denied('cizí člověk signál neslyší', 'select 1 from realtime.messages');
select t.denied('cizí člověk signál nepošle', $$insert into realtime.messages (topic, extension) values ('x', 'broadcast')$$, 'row-level security');
select t.visitor();
select t.denied('nepřihlášený signál neslyší', 'select 1 from realtime.messages');
select t.logout();
select set_config('realtime.topic', 'jiny:' || t.id('fc'), false);
select t.login('fc');
select t.denied('jiný soukromý kanál si nikdo neotevře', 'select 1 from realtime.messages');

-- ---------------------------------------------------------------- video musí projít kontrolou
select t.logout();
insert into public.monthly_challenges (month, title_cs) values (public.current_challenge_month(), 'Testovací téma') on conflict do nothing;
select t.login('fa');
select t.denied('nezkontrolované video výzva nepřijme',
  $$insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('fa'), t.id('fa') || '/v1.mp4', 'r2:challenge/' || t.id('fa') || '/v1.mp4')$$, 'UPLOAD_NOT_CHECKED');
select t.denied('nezkontrolované video pro trenéra taky ne',
  $$insert into public.training_videos (athlete_id, log_id, storage_path, in_r2) values (t.id('fa'), 'l1', t.id('fa') || '/t1.mp4', true)$$, 'UPLOAD_NOT_CHECKED');
select t.denied('kontrolu si sám nezapíšu', $$insert into public.checked_uploads (ref, user_id) values ('r2:challenge/x', t.id('fa'))$$, 'permission denied');
select t.denied('kontrolu si sám nespotřebuju', $$select public.use_checked_upload('x')$$, 'permission denied');
select t.checked('r2:challenge/' || t.id('fa') || '/v1.mp4'), t.checked('r2:training/' || t.id('fa') || '/t1.mp4');
select t.allowed('zkontrolované video projde, nezkontrolovaný náhled se nepoužije',
  $$insert into public.challenge_videos (user_id, storage_path, video_url, thumbnail_url) values (t.id('fa'), t.id('fa') || '/v1.mp4', 'r2:challenge/' || t.id('fa') || '/v1.mp4', 'r2:challenge/' || t.id('fa') || '/v1.jpg')$$);
select t.eq('bez náhledu', $$select coalesce(thumbnail_url, 'žádný') from public.challenge_videos where user_id = t.id('fa')$$, 'žádný');
select t.allowed('zkontrolované video pro trenéra projde',
  $$insert into public.training_videos (athlete_id, log_id, storage_path, in_r2) values (t.id('fa'), 'l1', t.id('fa') || '/t1.mp4', true)$$);
select t.logout();
select t.eq('zápis o kontrole se spotřeboval', $$select count(*)::text from public.checked_uploads where user_id = t.id('fa')$$, '0');

-- ---------------------------------------------------------------- smazání účtu
select t.login('fc');
select t.denied('bez zadání hesla účet nesmažu', 'select public.delete_my_account()', 'REAUTH_REQUIRED');
select t.login('fc', p_password_ago => '11 minutes');
select t.denied('heslo zadané dávno nestačí', 'select public.delete_my_account()', 'REAUTH_REQUIRED');
select t.login('fc', p_password_ago => '1 minute');
select t.allowed('po zadání hesla účet smažu', 'select public.delete_my_account()');
select t.login('fhost');
select t.allowed('host smaže účet bez hesla', 'select public.delete_my_account()');
select t.logout();
select t.eq('oba účty jsou pryč', $$select count(*)::text from auth.users where id in (t.id('fc'), t.id('fhost'))$$, '0');
-- uklidit po sobě, další testy počítají vlastní data
delete from auth.users where id in (t.id('fa'), t.id('fb'));
delete from realtime.messages;
truncate net.sent, public.web_push_outbox;
