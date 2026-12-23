select t.logout() \g /dev/null
\pset tuples_only on
select 'NEPROŠLO: ' || name || ' (' || coalesce(detail, '') || ')' from t.results where not ok order by id;
select count(*) filter (where ok) || ' z ' || count(*) || ' kontrol databáze prošlo' from t.results;
do $$ begin
  if exists (select 1 from t.results where not ok) then raise exception 'testy databáze neprošly'; end if;
end $$;
