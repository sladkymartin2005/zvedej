-- Úklid videí (moderation-sync) občas trvá déle než 5 sekund, po kterých pg_net sám od sebe přestane čekat.
-- Hlídání provozu to pak hlásí jako chybu, i když funkce jen běží déle. Databáze teď počká až 30 sekund.
-- Mění se jen doba čekání. Migraci lze pustit opakovaně, na data nesahá.
create or replace function public.challenge_videos_moderation_sync()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  perform net.http_post(
    url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/moderation-sync',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 30000
  );
  return null;
exception when others then
  raise warning 'moderation-sync: %', sqlerrm;
  return null;
end $$;
revoke execute on function public.challenge_videos_moderation_sync() from public, anon, authenticated;

-- stejné jméno úlohy = přepíše se ta dosavadní
select cron.schedule(
  'zvedej-moderation-sync', '29 * * * *',
  $$ select net.http_post(
       url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/moderation-sync',
       body := '{}'::jsonb,
       headers := '{"Content-Type": "application/json"}'::jsonb,
       timeout_milliseconds := 30000) $$
);
