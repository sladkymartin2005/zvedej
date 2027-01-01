-- Oddělení účtů: co smí a nesmí cizí člověk, přítel, trenér, blokovaný, host, dítě a správce.
\o /dev/null
select t.user('a', '1990-01-01'), t.user('b', '1991-01-01'), t.user('c', '1992-01-01'),
       t.user('trener', '1980-01-01'), t.user('spravce', '1985-01-01'),
       t.user('teen', (current_date - interval '16 years')::date),
       t.user('bezdata', null),
       t.user('host', null, true);
update public.profiles set is_admin = true where id = t.id('spravce');
insert into public.user_training (user_id, data) values
  (t.id('a'), '{"maxes":{"snatch":90},"logs":[],"meets":[{"id":"m1","name":"Tajný závod","bodyweight":81.2,"weightCategory":"85"}]}'),
  (t.id('teen'), '{"maxes":{},"logs":[],"meets":[{"id":"m1","name":"Tajný závod"}]}');
insert into public.monthly_challenges (month, title_cs) values (public.current_challenge_month(), 'Testovací téma') on conflict do nothing;

-- ---------------------------------------------------------------- nepřihlášený
select t.visitor();
select t.denied('nepřihlášený nečte ' || x, format('select 1 from public.%I limit 1', x))
  from unnest(array['profiles','profile_private','user_training','messages','friendships','challenge_videos','video_likes',
    'coach_links','assigned_plans','workout_comments','training_videos','content_reports','moderation_notices','moderation_appeals',
    'push_tokens','presence','user_blocks','monthly_winners','r2_uploads','web_push_outbox']) x;
select t.logout();
select t.eq('nepřihlášený má práva jen ke čtení klubů a témat',
  $$select string_agg(distinct table_name || ':' || privilege_type, ',' order by table_name || ':' || privilege_type) from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'$$,
  'clubs:SELECT,monthly_challenges:SELECT');
select t.eq('nepřihlášený spustí jen vyjmenované funkce',
  $$select string_agg(p.proname, ',' order by p.proname) from pg_proc p
     where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype and has_function_privilege('anon', p.oid, 'execute')
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')$$,
  'current_challenge_month');
select t.eq('přihlášený nemá TRUNCATE, TRIGGER ani REFERENCES',
  $$select count(*)::text from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')$$, '0');
select t.eq('RLS je zapnuté na všech tabulkách',
  $$select count(*)::text from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity$$, '0');

-- ---------------------------------------------------------------- vlastní a cizí data
select t.login('a');
select t.eq('vlastní trénink čtu', 'select count(*)::text from public.user_training', '1');
select t.allowed('vlastní trénink uložím', $$update public.user_training set data = data || '{"x":1}' where user_id = t.id('a')$$);
select t.allowed('vlastní tělesnou hmotnost uložím (upsert z aplikace)',
  $$insert into public.profile_private (user_id, bodyweight) values (t.id('a'), 81.5)
    on conflict (user_id) do update set user_id = excluded.user_id, bodyweight = excluded.bodyweight$$);
select t.allowed('vlastní profil upravím (upsert z aplikace)',
  $$insert into public.profiles (id, motto) values (t.id('a'), 'Ahoj') on conflict (id) do update set id = excluded.id, motto = excluded.motto$$);
select t.login('b');
select t.eq('cizí trénink nečtu', $$select count(*)::text from public.user_training where user_id = t.id('a')$$, '0');
select t.denied('cizí trénink nepřepíšu', $$update public.user_training set data = '{}' where user_id = t.id('a')$$);
select t.denied('trénink cizím jménem nevložím', $$insert into public.user_training (user_id, data) values (t.id('c'), '{}')$$);
select t.denied('cizí trénink nesmažu', $$delete from public.user_training where user_id = t.id('a')$$);
select t.denied('cizí soukromé údaje nečtu', $$select 1 from public.profile_private where user_id = t.id('a')$$);
select t.denied('cizí profil nezměním', $$update public.profiles set motto = 'x' where id = t.id('a')$$);
select t.denied('nestanu se správcem', $$update public.profiles set is_admin = true where id = t.id('b')$$);
select t.denied('příznak správce u cizího profilu nečtu', $$select is_admin from public.profiles$$);
select t.denied('důvod zablokování u profilu nečtu', $$select ban_reason from public.profiles$$);
select t.denied('cizí závody nečtu', $$select 1 where public.friend_meets(t.id('a')) is not null$$);
select t.denied('trénink cizího člověka nečtu jako trenér', $$select public.coach_athlete_training(t.id('a'))$$, 'FORBIDDEN');
select t.denied('moderaci neotevřu', $$select * from public.admin_list_reports()$$, 'FORBIDDEN');
select t.denied('odvolání jiných nevidím', $$select * from public.admin_list_appeals()$$, 'FORBIDDEN');
select t.denied('nikoho neodblokuju', $$select public.admin_unban(t.id('a'))$$, 'FORBIDDEN');
select t.denied('cizí video neodstraním', $$select public.admin_remove_video(gen_random_uuid(), 'x')$$, 'FORBIDDEN');
select t.denied('oznámení cizímu nepošlu', $$select public.send_push(t.id('a'), 'message', '{}', '{}', '{}')$$);

-- ---------------------------------------------------------------- profilová fotka
select t.login('a');
select t.denied('fotka z cizí adresy neprojde', $$update public.profiles set avatar_url = 'https://sledovac.example/x.png' where id = t.id('a')$$, 'INVALID_AVATAR');
select t.denied('fotka z cizí složky neprojde',
  $$update public.profiles set avatar_url = 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/avatars/' || t.id('b') || '/avatar-1.jpg' where id = t.id('a')$$, 'INVALID_AVATAR');
select t.allowed('vlastní nahraná fotka projde',
  $$update public.profiles set avatar_url = 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/avatars/' || t.id('a') || '/avatar-1.jpg' where id = t.id('a')$$);
select t.allowed('fotku jde odebrat', $$update public.profiles set avatar_url = null where id = t.id('a')$$);
select t.allowed('barvu kolečka si vyberu', $$update public.profiles set avatar_color = 'green' where id = t.id('a')$$);
select t.denied('neznámá barva neprojde', $$update public.profiles set avatar_color = 'url(x)' where id = t.id('a')$$);
select t.denied('barvu cizího profilu nezměním', $$update public.profiles set avatar_color = 'red' where id = t.id('b')$$);

-- ---------------------------------------------------------------- přátelství
select t.login('b');
select t.allowed('žádost o přátelství pošlu', $$insert into public.friendships (requester_id, addressee_id) values (t.id('b'), t.id('a'))$$);
select t.denied('rovnou přijaté přátelství nevložím', $$insert into public.friendships (requester_id, addressee_id, status) values (t.id('b'), t.id('c'), 'accepted')$$);
select t.denied('vlastní žádost si nepřijmu', $$update public.friendships set status = 'accepted' where requester_id = t.id('b')$$);
select t.login('a');
select t.denied('žádost nepřepíšu na přátelství s někým jiným',
  $$update public.friendships set requester_id = t.id('teen'), status = 'accepted' where addressee_id = t.id('a')$$);
select t.allowed('žádost přijmu', $$update public.friendships set status = 'accepted' where requester_id = t.id('b') and addressee_id = t.id('a')$$);
select t.login('b');
select t.eq('přítel vidí závody bez tělesné hmotnosti', $$select (public.friend_meets(t.id('a')) -> 0 ->> 'name') || coalesce(public.friend_meets(t.id('a')) -> 0 ->> 'bodyweight', '')$$, 'Tajný závod');

-- ---------------------------------------------------------------- skrytá kategorie
select t.eq('přítel vidí kategorii u závodu, když ji člověk ukazuje', $$select public.friend_meets(t.id('a')) -> 0 ->> 'weightCategory'$$, '85');
select t.login('a');
select t.allowed('kategorii uložím i do soukromé části',
  $$insert into public.profile_private (user_id, bodyweight, birth_year, age_group, weight_category) values (t.id('a'), 81.5, 1990, 'M35', '85')
    on conflict (user_id) do update set user_id = excluded.user_id, bodyweight = excluded.bodyweight, birth_year = excluded.birth_year,
      age_group = excluded.age_group, weight_category = excluded.weight_category$$);
select t.allowed('kategorii ukážu',
  $$update public.profiles set birth_year = 1990, age_group = 'M35', weight_category = '85', show_category = true where id = t.id('a')$$);
select t.login('b');
select t.eq('ukázanou kategorii vidí ostatní', $$select concat_ws(',', birth_year, age_group, weight_category) from public.profiles where id = t.id('a')$$, '1990,M35,85');
select t.login('a');
select t.allowed('kategorii skryju (upsert z aplikace)',
  $$insert into public.profiles (id, birth_year, age_group, weight_category, show_category) values (t.id('a'), 1990, 'M35', '85', false)
    on conflict (id) do update set id = excluded.id, birth_year = excluded.birth_year, age_group = excluded.age_group,
      weight_category = excluded.weight_category, show_category = excluded.show_category$$);
select t.eq('svou skrytou kategorii dál vidím', $$select concat_ws(',', birth_year, age_group, weight_category) from public.profile_private$$, '1990,M35,85');
select t.login('b');
select t.eq('skrytou kategorii ani ročník ostatní nezjistí', $$select concat_ws(',', birth_year, age_group, weight_category) from public.profiles where id = t.id('a')$$, '');
select t.eq('přítel nevidí skrytou kategorii ani u závodu', $$select coalesce(public.friend_meets(t.id('a')) -> 0 ->> 'weightCategory', '')$$, '');
select t.login('a');
select t.allowed('starší aplikace skrytou kategorii neprozradí', $$update public.profiles set weight_category = '85' where id = t.id('a')$$);
select t.eq('po zápisu je kategorie pořád skrytá', $$select coalesce(weight_category, '') from public.profiles where id = t.id('a')$$, '');
select t.logout();
update public.profiles set show_category = true where id = t.id('a');
select t.login('b');

-- ---------------------------------------------------------------- tréninkové osobáky
select t.logout();
update public.user_training set data = data || '{"logs":[{"exercises":[
  {"exerciseId":"snatch","sets":[{"reps":1,"kg":92.5,"done":true},{"reps":1,"kg":99,"done":false,"failed":true},{"reps":1,"kg":"120","done":true}]},
  {"exerciseId":"clean_jerk","sets":[{"reps":1,"kg":115,"done":true},{"reps":2,"kg":110,"done":true}]}]}]}' where user_id = t.id('a');
select t.login('b');
select t.eq('tréninkové osobáky jsou výchozí skryté', $$select show_training_prs::text from public.profiles where id = t.id('a')$$, 'false');
select t.denied('skryté tréninkové osobáky nezjistí ani přítel', $$select 1 where public.shared_training_prs(t.id('a')) is not null$$);
select t.denied('cizí tréninkové osobáky nezapnu', $$update public.profiles set show_training_prs = true where id = t.id('a')$$);
select t.login('a');
select t.allowed('svoje tréninkové osobáky ukážu', $$update public.profiles set show_training_prs = true where id = t.id('a')$$);
select t.login('c');
select t.eq('ukázané tréninkové osobáky vidí i cizí, nezdařené pokusy ne',
  $$select concat_ws('/', p ->> 'snatch', p ->> 'cleanJerk') from public.shared_training_prs(t.id('a')) p$$, '92.5/115');
select t.eq('samotný trénink cizí dál nečte', $$select count(*)::text from public.user_training where user_id = t.id('a')$$, '0');
select t.login('host');
select t.denied('host tréninkové osobáky nečte', $$select 1 where public.shared_training_prs(t.id('a')) is not null$$);
select t.logout();
update public.profiles set is_public = false where id = t.id('a');
select t.login('c');
select t.denied('u skrytého profilu cizí tréninkové osobáky nečte', $$select 1 where public.shared_training_prs(t.id('a')) is not null$$);
select t.login('b');
select t.allowed('přítel je u skrytého profilu vidí', $$select 1 where public.shared_training_prs(t.id('a')) is not null$$);
select t.logout();
update public.profiles set is_public = true where id = t.id('a');

-- ---------------------------------------------------------------- skrytý profil
select t.logout();
update public.profiles set is_public = false where id = t.id('c');
select t.login('b');
select t.denied('skrytý profil nevidím', $$select 1 from public.profiles where id = t.id('c')$$);
insert into public.friendships (requester_id, addressee_id) values (t.id('b'), t.id('c'));
select t.denied('nevyřízená žádost skrytý profil neodkryje', $$select 1 from public.profiles where id = t.id('c')$$);
select t.login('c');
select t.eq('příjemce žádosti vidí, kdo ji poslal', $$select count(*)::text from public.profiles where id = t.id('b')$$, '1');
select t.login('trener');
update public.profiles set is_coach = true where id = t.id('trener');
insert into public.coach_links (coach_id, athlete_id) values (t.id('trener'), t.id('c')), (t.id('trener'), t.id('teen'));
select t.denied('nevyřízené pozvání od trenéra profil neodkryje', $$select 1 from public.profiles where id in (t.id('c'), t.id('teen'))$$);
select t.eq('přehled týmu u nevyřízeného pozvání ukáže jen jméno',
  $$select string_agg(distinct k, ',' order by k) from public.coach_team() ct, jsonb_object_keys(ct.profile) k where ct.status = 'pending'$$,
  'avatar_color,avatar_url,first_name,id,last_name');
insert into public.messages (sender_id, recipient_id, body) values (t.id('trener'), t.id('c'), 'Ahoj');
select t.denied('jednostranná zpráva profil neodkryje', $$select 1 from public.profiles where id = t.id('c')$$);
select t.login('c');
select t.eq('příjemce zprávy vidí odesílatele', $$select count(*)::text from public.profiles where id = t.id('trener')$$, '1');
select t.allowed('trenéra přijmu', $$select public.accept_coach(t.id('trener'))$$);
select t.login('trener');
select t.eq('přijatý svěřenec je vidět', $$select count(*)::text from public.profiles where id = t.id('c')$$, '1');
select t.eq('přehled týmu neprozradí správcovství ani blokaci',
  $$select count(*)::text from public.coach_team() ct where ct.profile ?| array['is_admin','banned_at','ban_reason']$$, '0');
select t.allowed('přijatého svěřence trenér v týmu vidí', $$select 1 from public.coach_team() where status = 'accepted' and profile ->> 'first_name' = 'c'$$);
select t.login('c');
select t.eq('moji trenéři neprozradí správcovství ani blokaci',
  $$select count(*)::text from public.my_coaches() mc where mc.profile ?| array['is_admin','banned_at','ban_reason']$$, '0');

-- ---------------------------------------------------------------- trenér a svěřenec
select t.login('trener');
select t.allowed('trenér přiřadí plán svému svěřenci',
  $$insert into public.assigned_plans (coach_id, athlete_id, source_plan_id, plan) values (t.id('trener'), t.id('c'), 'p1', '{"name":"Plán"}')$$);
select t.denied('trenér nepřiřadí plán cizímu',
  $$insert into public.assigned_plans (coach_id, athlete_id, source_plan_id, plan) values (t.id('trener'), t.id('a'), 'p1', '{}')$$);
select t.denied('obří plán neprojde',
  $$insert into public.assigned_plans (coach_id, athlete_id, source_plan_id, plan) values (t.id('trener'), t.id('c'), 'p2', jsonb_build_object('x', repeat(md5(random()::text), 20000)))$$);
select t.login('a');
select t.denied('obří trénink neprojde',
  $$update public.user_training set data = (select jsonb_agg(md5(i::text)) from generate_series(1, 300000) i) where user_id = t.id('a')$$);

-- ---------------------------------------------------------------- zprávy a blokování
select t.login('b');
select t.allowed('příteli napíšu', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('b'), t.id('a'), 'Ahoj')$$);
select t.denied('zprávu cizím jménem nepošlu', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('a'), t.id('b'), 'x')$$);
select t.denied('dospělý cizí člověk nenapíše nezletilému', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('b'), t.id('teen'), 'x')$$, 'MINOR_PROTECTED');
select t.login('c');
select t.denied('cizí konverzaci nečtu', $$select 1 from public.messages where recipient_id = t.id('a')$$);
select t.login('a');
select t.denied('přijatou zprávu nepřepíšu', $$with u as (update public.messages set body = 'podvrh' where recipient_id = t.id('a') returning body) select 1 from u where body = 'podvrh'$$);
select t.checked('r2:challenge/' || t.id('a') || '/v1.mp4');
insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('a'), t.id('a') || '/v1.mp4', 'r2:challenge/' || t.id('a') || '/v1.mp4');
select t.login('b');
select t.eq('video přihlášený vidí', $$select count(*)::text from public.challenge_videos where user_id = t.id('a')$$, '1');
select t.allowed('video cizímu olajkuju', $$insert into public.video_likes (video_id, user_id) select id, t.id('b') from public.challenge_videos where user_id = t.id('a')$$);
select t.denied('druhý like stejného videa neprojde', $$insert into public.video_likes (video_id, user_id) select id, t.id('b') from public.challenge_videos where user_id = t.id('a')$$);
select t.denied('počet liků nepřepíšu', $$update public.challenge_videos set likes_count = 999$$);
select t.login('a');
select t.eq('opakovaný like se započítá jednou', $$select likes_count::text from public.challenge_videos where user_id = t.id('a')$$, '1');
select t.denied('vlastní video neolajkuju', $$insert into public.video_likes (video_id, user_id) select id, t.id('a') from public.challenge_videos where user_id = t.id('a')$$);
select t.denied('vlastní počet liků nepřepíšu', $$update public.challenge_videos set likes_count = 999 where user_id = t.id('a')$$);
select t.allowed('zablokuju b', $$insert into public.user_blocks (blocker_id, blocked_id) values (t.id('a'), t.id('b'))$$);
select t.eq('zablokovaného v seznamu blokovaných vidím', $$select count(*)::text from public.profiles where id = t.id('b')$$, '1');
select t.login('b');
select t.denied('zablokovaný nevidí můj profil', $$select 1 from public.profiles where id = t.id('a')$$);
select t.denied('zablokovaný nevidí moje videa', $$select 1 from public.challenge_videos where user_id = t.id('a')$$);
select t.denied('zablokovaný mi nenapíše', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('b'), t.id('a'), 'x')$$, 'BLOCKED');
select t.denied('zablokovaný nepošle žádost', $$insert into public.friendships (requester_id, addressee_id) values (t.id('b'), t.id('a'))$$);
select t.denied('zablokovaný nečte moje tréninkové osobáky', $$select 1 where public.shared_training_prs(t.id('a')) is not null$$);
select t.denied('zablokovaný nečte moje závody', $$select 1 where public.friend_meets(t.id('a')) is not null$$);
select t.denied('nezjistím, že mě někdo zablokoval', $$select 1 from public.user_blocks$$);

-- ---------------------------------------------------------------- host
select t.login('teen');
select t.checked('r2:challenge/' || t.id('teen') || '/v1.mp4');
insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('teen'), t.id('teen') || '/v1.mp4', 'r2:challenge/' || t.id('teen') || '/v1.mp4');
select t.login('host');
select t.denied('host nevidí video dospělého', $$select 1 from public.challenge_videos where user_id = t.id('a')$$);
select t.denied('host nevidí veřejný profil dospělého', $$select 1 from public.profiles where id = t.id('a')$$);
select t.denied('host nevidí vítěze měsíce', $$select 1 from public.monthly_winners$$);
select t.denied('host nevidí video nezletilého', $$select 1 from public.challenge_videos where user_id = t.id('teen')$$);
select t.denied('host nevidí profil nezletilého', $$select 1 from public.profiles where id = t.id('teen')$$);
select t.denied('host nepošle zprávu', $$insert into public.messages (sender_id, recipient_id, body) values (t.id('host'), t.id('a'), 'x')$$);
select t.denied('host nepožádá o přátelství', $$insert into public.friendships (requester_id, addressee_id) values (t.id('host'), t.id('a'))$$);
select t.denied('host nenahraje video', $$insert into public.challenge_videos (user_id, storage_path, video_url) values (t.id('host'), t.id('host') || '/v1.mp4', 'x')$$);
select t.eq('hosta server odmítne u nahrání do R2', $$select public.r2_upload_check()$$, 'restricted');
select t.allowed('host si uloží trénink', $$insert into public.user_training (user_id, data) values (t.id('host'), '{}')$$);

-- ---------------------------------------------------------------- věková hranice (Česko 15, jinde 16)
select t.logout();
select t.denied('14letý se v Česku nezaregistruje', $$select t.user('cz14', (current_date - interval '15 years' + interval '1 day')::date)$$, 'UNDER_AGE');
select t.allowed('v den 15. narozenin se v Česku zaregistruje', $$select t.user('cz15', (current_date - interval '15 years')::date)$$);
select t.denied('15letý se na Slovensku nezaregistruje',
  $$select t.user('sk15', (current_date - interval '16 years' + interval '1 day')::date, false, '{"country":"SK"}')$$, 'UNDER_AGE');
select t.allowed('v den 16. narozenin se na Slovensku zaregistruje', $$select t.user('sk16', (current_date - interval '16 years')::date, false, '{"country":"SK"}')$$);
select t.denied('15letý se v jiné zemi nezaregistruje',
  $$select t.user('jinde15', (current_date - interval '15 years')::date, false, '{"country":"OTHER"}')$$, 'UNDER_AGE');
select t.denied('neznámá země se bere jako cizina',
  $$select t.user('de15', (current_date - interval '15 years')::date, false, '{"country":"DE"}')$$, 'UNDER_AGE');
select t.eq('odmítnutá registrace nenechá v databázi nic',
  $$select count(*)::text from auth.users where email in ('cz14@example.test', 'sk15@example.test', 'jinde15@example.test', 'de15@example.test')$$, '0');
select t.eq('po souhlasu rodiče v databázi nezůstalo nic',
  $$select (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname ~ 'parent')
        || ':' || (select count(*) from information_schema.columns where table_schema = 'public' and column_name ~ 'parent')$$, '0:0');
select t.denied('bez registrace se nikdo nový nedostane dovnitř', $$insert into auth.users (is_anonymous) values (true)$$, 'ACCOUNT_REQUIRED');
select t.login('host');
select t.denied('host mladší 15 let účet nedokončí',
  $$select public.complete_registration('X', 'Y', (current_date - interval '14 years')::date, 'CZ', 'v1')$$, 'UNDER_AGE');
select t.denied('15letý host mimo Česko účet nedokončí',
  $$select public.complete_registration('X', 'Y', (current_date - interval '15 years')::date, 'SK', 'v1')$$, 'UNDER_AGE');
select t.login('cz15');
select t.eq('15letý v Česku má účet bez omezení', 'select public.is_restricted()::text', 'false');
select t.denied('nezletilý si nezmění datum narození', $$update public.profile_private set birth_date = '1990-01-01' where user_id = t.id('cz15')$$);
select t.denied('nezletilý si údaje nesmaže a nezaloží znovu', $$delete from public.profile_private where user_id = t.id('cz15')$$);
select t.denied('nezletilý registraci nezopakuje s jiným věkem', $$select public.complete_registration('X', 'Y', '1990-01-01')$$);
select t.logout();
select t.eq('nezletilý je na začátku skrytý', $$select is_public::text from public.profiles where id = t.id('cz15')$$, 'false');
select t.login('bezdata');
select t.eq('účet bez data narození je omezený', 'select public.is_restricted()::text', 'true');
select t.logout();
select t.eq('účet bez data narození není veřejný', $$select is_public::text from public.profiles where id = t.id('bezdata')$$, 'false');
select t.login('bezdata');
select t.denied('účet bez data narození nedokončí nikdo mladší',
  $$select public.complete_registration('Eva', 'Nová', (current_date - interval '14 years')::date, 'CZ', 'v1')$$, 'UNDER_AGE');
select t.allowed('registraci jednou dokončím', $$select public.complete_registration('Eva', 'Nová', '1995-05-05', 'CZ', 'v1')$$);
select t.eq('po doplnění data omezení končí', 'select public.is_restricted()::text', 'false');

-- ---------------------------------------------------------------- oznámení na web
select t.login('c');
select t.denied('odběr na cizí server neprojde',
  $$select public.register_web_push('{"endpoint":"https://vnitrni.example/x","keys":{"p256dh":"a","auth":"b"}}', 'cs', true, true)$$, 'INVALID_SUBSCRIPTION');
select t.denied('podvržená doména neprojde',
  $$select public.register_web_push('{"endpoint":"https://fcm.googleapis.com.zly.example/x","keys":{"p256dh":"a","auth":"b"}}', 'cs', true, true)$$, 'INVALID_SUBSCRIPTION');
select t.allowed('odběr u prohlížeče projde: ' || u, format($$select public.register_web_push('{"endpoint":"%s","keys":{"p256dh":"a","auth":"b"}}', 'cs', true, true)$$, u))
  from unnest(array['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-db5p.notify.windows.com/w/?token=x']) u;

-- ---------------------------------------------------------------- limity proti zahlcení
select t.logout();
select t.user('spam', '1990-01-01'), t.user('cil', '1990-01-01');
select t.login('spam');
select t.denied('opakované žádosti o přátelství narazí na limit', $q$do $$ begin
  for i in 1..60 loop
    insert into public.friendships (requester_id, addressee_id) values (t.id('spam'), t.id('cil'));
    delete from public.friendships where requester_id = t.id('spam');
  end loop; end $$ $q$, 'RATE_LIMIT');
select t.denied('hromadné nahlašování narazí na limit', $q$do $$ begin
  for i in 1..60 loop
    insert into public.content_reports (reporter_id, kind, target_user_id, reason) values (t.id('spam'), 'user', t.id('cil'), 'x');
  end loop; end $$ $q$, 'RATE_LIMIT');
select t.denied('hromadné zprávy narazí na limit', $q$do $$ begin
  for i in 1..700 loop
    insert into public.messages (sender_id, recipient_id, body) values (t.id('spam'), t.id('cil'), 'x');
    if i = 1 then perform t.report(true, 'běžná zpráva projde'); end if;
  end loop; end $$ $q$);

-- ---------------------------------------------------------------- správce a dvoufázové ověření
select t.login('spravce');
select t.eq('správce bez druhého faktoru pracuje jako dosud', 'select public.is_admin()::text', 'true');
select t.logout();
insert into auth.mfa_factors (user_id, status) values (t.id('spravce'), 'verified');
select t.login('spravce', 'aal1');
select t.eq('se zapnutým druhým faktorem heslo nestačí', 'select public.is_admin()::text', 'false');
select t.login('spravce', 'aal2');
select t.eq('po ověření druhého faktoru je správcem', 'select public.is_admin()::text', 'true');
select t.logout();
delete from auth.mfa_factors;
\o
