-- Odpočet do závodu je ve Svazu, klepnutí na upozornění proto otevře Svaz (dřív Tréninky). Jinak je funkce stejná.
create or replace function public.remind_meets(p_today date default (now() at time zone 'Europe/Prague')::date)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  r record;
begin
  for r in
    with due as (
      select to_char(p_today + n, 'YYYY-MM-DD') as day,
             case n when 1 then '{"cs": "Zítra je závod", "sk": "Zajtra sú preteky", "en": "Competition tomorrow"}'
                    when 7 then '{"cs": "Za týden je závod", "sk": "O týždeň sú preteky", "en": "Competition in one week"}'
                    when 14 then '{"cs": "Za dva týdny je závod", "sk": "O dva týždne sú preteky", "en": "Competition in two weeks"}'
                    when 21 then '{"cs": "Za tři týdny je závod", "sk": "O tri týždne sú preteky", "en": "Competition in three weeks"}'
                    else '{"cs": "Za měsíc je závod", "sk": "O mesiac sú preteky", "en": "Competition in one month"}'
             end::jsonb as title
        from generate_series(1, 31) n
       where n in (1, 7, 14, 21) or (p_today + n - interval '1 month')::date = p_today
    ),
    mine as (
      select t.user_id, due.title, left(m ->> 'title', 120) as name, left(m ->> 'place', 80) as place,
             row_number() over (partition by t.user_id order by m ->> 'date', m ->> 'id') as i
        from public.user_training t
       cross join lateral jsonb_array_elements(
               case when jsonb_typeof(t.data -> 'goingMeets') = 'array' then t.data -> 'goingMeets' else '[]'::jsonb end) m
        join due on due.day = m ->> 'date'
       where m ->> 'going' = 'true' and m ->> 'title' <> ''
         and exists (select 1 from public.push_tokens p where p.user_id = t.user_id)
    )
    -- víc závodů v jeden den je výjimka, desítky by byly zneužití
    select * from mine where i <= 3
  loop
    -- druh je pro každý závod jiný, jinak by druhé upozornění na webu nahradilo první (public/sw.js, tag)
    perform public.send_push(r.user_id, 'meet-' || r.i, r.title,
      (select jsonb_build_object('cs', b, 'sk', b, 'en', b) from (select concat_ws(', ', r.name, nullif(r.place, '')) as b) x),
      '{"url": "/"}');
  end loop;
end $$;
revoke execute on function public.remind_meets(date) from public, anon, authenticated;
