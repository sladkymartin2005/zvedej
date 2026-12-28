\o /dev/null
select t.logout();
select t.user('mediaowner', '1993-01-01'), t.user('mediaguest', null, true), t.user('mediaother', '1992-01-01');
insert into public.checked_uploads(ref,user_id,created_at) values
  ('r2:training/' || t.id('mediaowner') || '/old.mp4',t.id('mediaowner'),now()-interval '1 hour'),
  ('r2:training/' || t.id('mediaowner') || '/other.mp4',t.id('mediaother'),now());
select t.eq('pomocné dotazy k blokacím nejsou v rozhraní public',
  $$select count(*)::text from pg_proc where pronamespace='public'::regnamespace and proname in ('blocked_me','blocked_pairs','can_see_profile')$$,'0');
select t.login('mediaowner');
select t.denied('nelze vypsat skryté blokace přímo', 'select * from zvedej_internal.blocked_me()', 'permission denied');
select t.denied('nelze vypsat dvojice s blokací přímo', 'select * from zvedej_internal.blocked_pairs()', 'permission denied');
select t.denied('nelze samostatně volat pravidlo viditelnosti profilů',
  'select zvedej_internal.can_see_profile(auth.uid(), true, false)', 'permission denied');
select t.denied('nové veřejné video mimo R2 neprojde',
  $$insert into public.challenge_videos(user_id, storage_path, video_url) values(t.id('mediaowner'), t.id('mediaowner') || '/v.mp4','x')$$);
select t.denied('nové tréninkové video mimo R2 neprojde',
  $$insert into public.training_videos(athlete_id, log_id, storage_path) values(t.id('mediaowner'),'l',t.id('mediaowner') || '/v.mp4')$$);
select t.denied('prošlé potvrzení souboru nestačí',
  $$insert into public.training_videos(athlete_id, log_id, storage_path,in_r2) values(t.id('mediaowner'),'l',t.id('mediaowner') || '/old.mp4',true)$$, 'UPLOAD_NOT_CHECKED');
select t.denied('potvrzení jiného účtu nestačí',
  $$insert into public.training_videos(athlete_id, log_id, storage_path,in_r2) values(t.id('mediaowner'),'l',t.id('mediaowner') || '/other.mp4',true)$$, 'UPLOAD_NOT_CHECKED');
select t.denied('úložiště nepřijme video do ' || b,
  format('insert into storage.objects(bucket_id,name,owner) values(%L, auth.uid()::text || ''/v.mp4'',auth.uid())',b))
  from unnest(array['challenge-videos','training-videos']) b;
select t.allowed('profilové fotky fungují dál',
  $$insert into storage.objects(bucket_id,name,owner) values('avatars',auth.uid()::text || '/a.jpg',auth.uid())$$);
select t.denied('účet nevidí vstupenky', 'select * from zvedej_internal.tickets', 'permission denied');
select t.denied('účet nespustí úklid', $$select zvedej_internal.dispatch('moderation-sync')$$, 'permission denied');
select t.denied('účet nespotřebuje vstupenku', $$select public.consume_job_ticket('web-push', gen_random_uuid())$$, 'permission denied');
select t.login('mediaguest');
select t.denied('host nezavolá úlohu', $$select zvedej_internal.dispatch('web-push')$$, 'permission denied');
select t.visitor();
select t.denied('návštěvník nespustí úlohu', $$select public.consume_job_ticket('web-push',gen_random_uuid())$$,'permission denied');
select t.logout();
insert into zvedej_internal.tickets(id,job,expires_at) values
  (t.id('mediaowner'),'web-push',now()+interval '1 minute'),(t.id('mediaother'),'web-push',now()-interval '1 minute');
set role service_role;
select t.eq('vstupenka nejde použít pro jinou úlohu', $$select public.consume_job_ticket('moderation-sync', t.id('mediaowner'))::text$$,'false');
select t.eq('prošlou vstupenku nelze uplatnit', $$select public.consume_job_ticket('web-push',t.id('mediaother'))::text$$,'false');
select t.eq('platná vstupenka projde', $$select public.consume_job_ticket('web-push',t.id('mediaowner'))::text$$,'true');
select t.eq('další použití neprojde', $$select public.consume_job_ticket('web-push',t.id('mediaowner'))::text$$,'false');
reset role;
delete from storage.objects where bucket_id = 'avatars' and owner = t.id('mediaowner');
delete from auth.users where id in (t.id('mediaowner'),t.id('mediaother'),t.id('mediaguest'));
\o
