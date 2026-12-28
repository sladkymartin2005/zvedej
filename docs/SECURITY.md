# Zvedej – bezpečnost

Co aplikace řeší sama a co je potřeba zapnout v Supabase a Cloudflare po založení projektu.

## Hotovo v aplikaci

| Oblast | Jak |
| --- | --- |
| Data na sdíleném telefonu | Při odhlášení a smazání účtu se z telefonu smažou tréninky, rozpracovaný trénink, neodeslané změny i regenerace (`src/lib/localData.ts`). Na serveru zůstávají. |
| Upozornění | Klepnutí na upozornění otevře jen vnitřní obrazovku aplikace, nikdy cizí adresu (`src/lib/safePath.ts`). |
| Webová verze (CSP) | Skripty, styly, písma a service worker jen z vlastní domény; připojení jen k Supabase a Cloudflare Turnstile (`public/index.html`). |
| Přístup k datům | RLS na všech tabulkách, k tomu práva jen na to, co aplikace používá; přehled ve [vydani/opravneni.md](vydani/opravneni.md). Kontroly: `supabase/tests/run.sh`. |
| Nahrávání | Velikost a typ souborů hlídá úložiště (fotky 5 MB, videa 50 MB (limit bezplatného tarifu Supabase), jen obrázky / videa), soubory jen do vlastní složky, nejvýš 20 videí za 24 hodin (`20261211000000_security.sql`). |
| Formulář DSA | Nejvýš 30 oznámení za hodinu celkem a 5 z jednoho e-mailu; se zapnutou CAPTCHA se token ověřuje na serveru (edge funkce `submit-report`). |
| CAPTCHA | Cloudflare Turnstile u registrace, přihlášení, obnovy hesla a formuláře DSA – zapne se nastavením klíče (viz níže). |
| Závislosti | `npm audit`: kritická zranitelnost opravena; zbylé střední jsou ve vývojových nástrojích (eslint) a v parseru CSS uvnitř `react-native-svg`, který nezpracovává cizí vstup. |

## Zapnout po založení projektu

### 1. CAPTCHA (Cloudflare Turnstile)
1. dash.cloudflare.com → Turnstile → Add widget. Hostname: `zvedej.com` a `sladkymartin2005.github.io`. Režim: Managed.
2. Do EAS / `.env` přidej `EXPO_PUBLIC_TURNSTILE_SITE_KEY=<site key>`.
3. Supabase → Authentication → Attack Protection → Enable Captcha protection → Turnstile → vlož **secret key**.
4. Supabase → Edge Functions: nasaď `submit-report` a nastav secret `TURNSTILE_SECRET=<secret key>`.
5. Až CAPTCHA běží, zakaž odesílání formuláře DSA bez ní (SQL Editor):
   ```sql
   revoke execute on function public.submit_public_report(text, text, text, text, text, boolean) from anon, authenticated;
   ```

### 2. Přihlašování (Supabase → Authentication)
- Minimální délku hesla nastav v Supabase alespoň na 8 znaků. Při registraci, obnově a změně hesla aplikace ověří nové heslo přes [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords).
  Po odeslání formuláře posílá pouze prvních pět znaků SHA-1 s hlavičkou Add-Padding. Výsledek porovnává v zařízení a neukládá ho.
  Při známém úniku požádá o jiné heslo. Při výpadku nabídne opakování. Běžné přihlášení ani žádost o e-mail tím neprocházejí.
  Kontrola ve Zvedej nenahrazuje pravidlo na serveru. Přímé požadavky na Supabase ji mohou obejít. V tarifu Pro lze navíc zapnout Leaked password protection.
- **Rate limits**: ponechat výchozí, e-maily posílat přes vlastní SMTP (Resend), ne přes vestavěnou službu.
- **Multi-factor**: zapnout TOTP. **Správci** (účet s `is_admin`) si ho zapnou v aplikaci: Nastavení → Správa. Od té chvíle mají
  správcovská práva až po zadání kódu, hlídá to i databáze.
- **Sessions**: zapnout „Detect and revoke potentially compromised refresh tokens“.
- **URL Configuration**: Site URL a Redirect URLs jen na adresu webu a schéma aplikace `zvedej://`.

### 3. Kontrola zabezpečení
- Supabase → Advisors → **Security Advisor** a **Performance Advisor** spustit po každé migraci a opravit vše červené.
- Klíč `service_role` nikdy nedávat do aplikace ani do GitHubu – jen do secrets edge funkcí.

### 4. Zálohy, obnova a únik dat
Postupy, vzory oznámení a výměna klíčů jsou ve [vydani/provoz.md](vydani/provoz.md).

### 5. Pravidelně
- Měsíčně `npm audit` a `npx expo install --check`, aktualizovat opravné verze.
- Denně projít Nastavení → Správa (nahlášení, odvolání).
