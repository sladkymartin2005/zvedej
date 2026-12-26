-- Migrace 20261231100000_odpocet_zavodu: upozornění na závody označené „Jedu“.
\o /dev/null
select t.logout();
select t.user('za', '1995-01-01'), t.user('zb', '1995-01-01'), t.user('zc', '1995-01-01');
select t.login('za');
select public.register_push_token('ExponentPushToken[za]', 'ios', 'cs', false, false, true),
       public.register_web_push('{"endpoint":"https://web.push.apple.com/za","keys":{"p256dh":"x","auth":"y"}}', 'en', false, false, true);
select t.allowed('označené závody se uloží k tréninkům', $$insert into public.user_training (user_id, data) values (t.id('za'), '{"goingMeets": [
  {"id": "a", "title": "MČR juniorů", "date": "2027-03-31", "place": "Havířov", "going": true},
  {"id": "b", "title": "Zrušený", "date": "2027-03-31", "place": null, "going": false},
  {"id": "c", "title": "Liga", "date": "2027-05-15", "place": null, "going": true},
  {"id": "d", "title": "Pohár", "date": "2027-05-15", "place": "", "going": true}]}')$$);
select t.denied('upozornění si sám nespustím', $$select public.remind_meets()$$, 'permission denied');
select t.login('zb');
select public.register_push_token('ExponentPushToken[zb]', 'ios', 'cs', true, true, false);
insert into public.user_training (user_id, data) values (t.id('zb'), '{"goingMeets": [5, null, "x", {"date": "2027-13-99", "going": true}, {"date": "2027-03-31", "going": "ano", "title": "x"}, {"date": {"a": 1}, "going": true, "title": "x"}]}');
select t.login('zc');
insert into public.user_training (user_id, data) values (t.id('zc'), '{"goingMeets": "nesmysl"}');
select t.logout();

-- co přišlo při denním spouštění za celé období
create temp table prislo (den date, kdo text, nadpis text, telo text);
do $$
declare d date; v bigint;
begin
  for d in select generate_series('2027-02-20'::date, '2027-05-20'::date, '1 day')::date loop
    select coalesce(max(id), 0) into v from net.sent;
    perform public.remind_meets(d);
    insert into prislo select d, m ->> 'to', m ->> 'title', m ->> 'body'
      from net.sent s, jsonb_array_elements(s.body) m where s.id > v and s.url like '%exp.host%';
  end loop;
end $$;
select t.eq('měsíc předem, pak každý týden a den předem, vždy jednou',
  $$select string_agg(to_char(den, 'DD.MM.') || ' ' || nadpis, ', ' order by den) from prislo where telo = 'MČR juniorů, Havířov'$$,
  '28.02. Za měsíc je závod, 10.03. Za tři týdny je závod, 17.03. Za dva týdny je závod, 24.03. Za týden je závod, 30.03. Zítra je závod');
select t.eq('dva závody ve stejný den přijdou oba', $$select string_agg(telo, ',' order by telo) from prislo where den = '2027-05-14'$$, 'Liga,Pohár');
select t.eq('zrušené označení ani nesmyslná data nic nepošlou',
  $$select count(*)::text from prislo where telo like 'Zrušený%' or kdo <> 'ExponentPushToken[za]'$$, '0');
select t.eq('totéž ve webové aplikaci, v jazyce zařízení a s odkazem do Tréninků',
  $$select string_agg(payload ->> 'title' || ' ' || (payload ->> 'url'), ', ' order by id) from public.web_push_outbox where endpoint like '%/za' and payload ->> 'body' like 'MČR%'$$,
  'Competition in one month /training, Competition in three weeks /training, Competition in two weeks /training, Competition in one week /training, Competition tomorrow /training');
select t.eq('upozornění na dva závody se na webu nepřepíšou',
  $$select count(distinct payload ->> 'tag')::text from public.web_push_outbox where endpoint like '%/za'$$, '2');
select t.eq('spouští se každý den', $$select schedule from cron.job where jobname = 'zvedej-remind-meets'$$, '0 16 * * *');
select t.eq('trenér neuvidí, kam se svěřenec chystá',
  $$select string_agg((public.strip_for_coach('{"logs": [], "goingMeets": [{"id": "a"}]}', b) ? 'goingMeets')::text, ',') from (values (true), (false)) v(b)$$, 'false,false');
delete from public.web_push_outbox where endpoint like '%/za';
delete from auth.users where id in (t.id('za'), t.id('zb'), t.id('zc'));
