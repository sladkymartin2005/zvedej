-- Filtr nevhodných slov ve veřejných textech (popisek videa, motto).
\o /dev/null
select t.logout();
select t.user('psavec', '1995-01-01'), t.user('psavec2', '1995-01-01');
insert into public.blocked_terms (term) values ('zakazaneslovo'), ('spatnykmen*') on conflict do nothing;

select t.login('psavec');
select t.allowed('běžné motto s diakritikou projde', $$update public.profiles set motto = 'Žluťoučký kůň zvedá 100 kg' where id = t.id('psavec')$$);
select t.denied('zakázané slovo v mottu neprojde, ani velkým písmem a s diakritikou',
  $$update public.profiles set motto = 'Tohle je Zakázanéslovo!' where id = t.id('psavec')$$, 'TEXT_NOT_ALLOWED');
select t.denied('hvězdička v seznamu chytí i skloňování',
  $$update public.profiles set motto = 'spatnykmenem' where id = t.id('psavec')$$, 'TEXT_NOT_ALLOWED');
select t.allowed('slovo uvnitř jiného slova nevadí', $$update public.profiles set motto = 'nezakazaneslovovy' where id = t.id('psavec')$$);
select t.denied('popisek videa se zakázaným slovem neprojde',
  $$insert into public.challenge_videos (user_id, storage_path, video_url, caption)
    values (t.id('psavec'), t.id('psavec') || '/x.mp4', 'https://example.test/x.mp4', 'zakazaneslovo')$$, 'TEXT_NOT_ALLOWED');
select t.eq('aplikace se může zeptat předem, než začne nahrávat', $$select public.text_allowed('zakazaneslovo')::text || public.text_allowed('trh 80')::text$$, 'falsetrue');
select t.denied('seznam slov uživatel nepřečte', $$select * from public.blocked_terms$$, 'permission denied');
select t.logout();
select t.visitor();
select t.denied('nepřihlášený filtr nezkouší', $$select public.text_allowed('x')$$, 'permission denied');
select t.logout();
-- staré texty se nekontrolují zpětně: úprava jiného pole projde
update public.profiles set motto = null where id = t.id('psavec2');
alter table public.profiles disable trigger user;
update public.profiles set motto = 'zakazaneslovo' where id = t.id('psavec2');
alter table public.profiles enable trigger user;
select t.login('psavec2');
select t.allowed('změna jiného údaje projde i se starým mottem', $$update public.profiles set gender = 'M' where id = t.id('psavec2')$$);
select t.logout();
\o
