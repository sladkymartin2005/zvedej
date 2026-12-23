-- =====================================================================
--  Historie závodů na profilu přítele.
--  Tréninková data (user_training) dál čte jen vlastník; tahle funkce z nich potvrzenému příteli
--  vydá jen závody. Poznámku nikdy, hmotnost v den závodu (a tím i Sinclair) jen když ji vlastník
--  ukazuje ostatním (profiles.show_bodyweight). Kdo není přítel, dostane null.
-- =====================================================================
create or replace function public.friend_meets(p_user uuid)
returns jsonb language plpgsql stable security definer
set search_path = public
as $$
declare
  v_weight boolean;
  v_meets jsonb;
begin
  if auth.uid() is null
     or not public.are_friends(auth.uid(), p_user)
     or public.is_blocked(auth.uid(), p_user) then
    return null;
  end if;
  select coalesce(p.show_bodyweight, false) into v_weight from public.profiles p where p.id = p_user;
  select t.data -> 'meets' into v_meets from public.user_training t where t.user_id = p_user;
  if v_meets is null or jsonb_typeof(v_meets) <> 'array' then
    return '[]'::jsonb;
  end if;
  -- jen vyjmenovaná pole: co se do závodu přidá později, se přátelům samo neukáže
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m -> 'id',
      'date', m -> 'date',
      'name', m -> 'name',
      'place', m -> 'place',
      'clubId', m -> 'clubId',
      'clubName', m -> 'clubName',
      'snatch', m -> 'snatch',
      'cleanJerk', m -> 'cleanJerk',
      'weightCategory', m -> 'weightCategory',
      'rank', m -> 'rank',
      'updatedAt', m -> 'updatedAt',
      'bodyweight', case when v_weight then m -> 'bodyweight' end
    ))
    from jsonb_array_elements(v_meets) m
    where jsonb_typeof(m) = 'object'
  ), '[]'::jsonb);
end $$;

revoke execute on function public.friend_meets(uuid) from public, anon;
grant execute on function public.friend_meets(uuid) to authenticated;

-- ---------------------------------------------------------------------
--  Hmotnost a Sinclair jsou ve výchozím stavu skryté, u dospělých i nezletilých (GDPR čl. 25);
--  ukáže je každý sám v úpravě profilu. První verze tohoto souboru výchozí hodnotu zapínala,
--  proto se tu nastavuje výslovně. Celý soubor jde bezpečně spustit i opakovaně.
-- ---------------------------------------------------------------------
alter table public.profiles alter column show_bodyweight set default false;

-- API hned uvidí novou funkci
notify pgrst, 'reload schema';
