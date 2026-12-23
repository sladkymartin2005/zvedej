-- Odpověď na konkrétní zprávu v chatu
alter table public.messages
  add column if not exists reply_to uuid references public.messages (id) on delete set null;
create index if not exists messages_reply_to on public.messages (reply_to) where reply_to is not null;

-- odpovídat jde jen na zprávu ze stejné konverzace; jinak se zpráva uloží bez odkazu
create or replace function public.messages_check_reply()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.messages m
    where m.id = new.reply_to
      and ((m.sender_id = new.sender_id and m.recipient_id = new.recipient_id)
        or (m.sender_id = new.recipient_id and m.recipient_id = new.sender_id))
  ) then
    new.reply_to := null;
  end if;
  return new;
end $$;
drop trigger if exists messages_check_reply on public.messages;
create trigger messages_check_reply
before insert on public.messages
for each row execute function public.messages_check_reply();

-- po odeslání lze měnit jen read_at (reply_to smí jen zmizet, když se smaže původní zpráva)
create or replace function public.messages_only_read_at()
returns trigger language plpgsql
set search_path = public
as $$
begin
  if new.sender_id <> old.sender_id or new.recipient_id <> old.recipient_id or new.body <> old.body or new.created_at <> old.created_at
    or (new.reply_to is not null and new.reply_to is distinct from old.reply_to) then
    raise exception 'Only read_at can be changed';
  end if;
  return new;
end $$;

revoke execute on function public.messages_check_reply() from public, anon, authenticated;
revoke execute on function public.messages_only_read_at() from public, anon, authenticated;

-- API hned uvidí nový sloupec
notify pgrst, 'reload schema';
