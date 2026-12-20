-- Formulář DSA jde jen přes edge funkci submit-report (ověří CAPTCHA a volá funkci jako service_role).
-- Přímé volání bez CAPTCHA zakázáno (docs/SECURITY.md, krok 5). Na produkci provedeno 2026-12-20.
revoke execute on function public.submit_public_report(text, text, text, text, text, boolean) from anon, authenticated, public;
