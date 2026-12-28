-- Pouze pro pravidla RLS. Zachováme identitu funkcí, na kterou odkazují existující pravidla.
-- Volající nepotřebuje USAGE k privátnímu schématu. Nepřidávat ho do Data API.
alter function public.blocked_me() set schema zvedej_internal;
alter function public.blocked_pairs() set schema zvedej_internal;
alter function public.can_see_profile(uuid, boolean, boolean) set schema zvedej_internal;

revoke execute on function zvedej_internal.blocked_me(), zvedej_internal.blocked_pairs(),
  zvedej_internal.can_see_profile(uuid, boolean, boolean) from public, anon;
grant execute on function zvedej_internal.blocked_me(), zvedej_internal.blocked_pairs(),
  zvedej_internal.can_see_profile(uuid, boolean, boolean) to authenticated;
revoke all on schema zvedej_internal from public, anon, authenticated;
notify pgrst, 'reload schema';
