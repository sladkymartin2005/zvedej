import type { LegalDoc, LegalSection, LegalVars } from './types';

export const cs = ({ op, email, reportUrl }: LegalVars): Record<LegalDoc, LegalSection[]> => ({
  privacy: [
    {
      h: 'Ve zkratce',
      p: [
        'Ukládáme jen to, co aplikace potřebuje: tvůj účet, profil, tréninky, zprávy a videa, která nahraješ. Nemáme reklamu ani analytiku a tvoje údaje neprodáváme.',
        'Svoje data si kdykoli stáhneš a účet smažeš přímo v Nastavení. Deník regenerace (spánek, bolest, nálada) používáme jen s tvým výslovným souhlasem.',
      ],
    },
    {
      h: '1. Kdo za tvoje údaje odpovídá',
      p: [
        `Správcem osobních údajů je ${op} (dále „my“). S dotazem nebo žádostí napiš na ${email}.`,
        'Zvedej není oficiální aplikace Českého svazu vzpírání.',
      ],
    },
    {
      h: '2. Jaké údaje ukládáme',
      p: [
        'Účet: e-mail, heslo (jen v zašifrované podobě, neumíme ho přečíst), jméno, příjmení, datum narození, země kvůli věkové hranici a čas souhlasu s podmínkami. Bez nich účet založit nejde.',
        'Profil, který vyplníš dobrovolně: fotka, motto, klub, pohlaví, ročník, věková a hmotnostní kategorie, osobáky, tělesná hmotnost a nastavení viditelnosti.',
        'Tréninky: plány, zapsané nástupy, maxima, poznámky, hodnocení tréninku, historie závodů a závody, na které jedeš.',
        'Deník regenerace, jen když ho zapneš: spánek, energie, únava svalů, nálada, bolest nebo zranění. To jsou údaje o zdraví. Zdravotní údaje prosím nepiš do poznámek k tréninku, ty takovou ochranu nemají.',
        'Výzva a videa: nahraná videa a jejich náhledy, popisky, lajky a nahlášení.',
        'Komunikace: přátelství, spojení s trenérem, zprávy, blokování a nahlášení. Zprávy nečteme. Výjimkou je zpráva, kterou někdo nahlásí: tu uvidí správce, který nahlášení řeší.',
        'Technické údaje: identifikátor zařízení pro upozornění, čas poslední aktivity, jazyk. Servery našich dodavatelů si kvůli bezpečnosti krátce zaznamenají IP adresu a typ prohlížeče.',
        'Hlášení chyby, jen když na něj po pádu aplikace klepneš: technický popis chyby, obrazovka a verze aplikace, u hlášení neukládáme, kdo ho poslal. Provozovatel vidí i součty (kolik lidí aplikaci používá), ne kdo to je.',
      ],
    },
    {
      h: '3. Proč údaje používáme',
      p: [
        'Aby aplikace fungovala podle podmínek použití (čl. 6 odst. 1 písm. b GDPR): účet, profil, tréninky, výzva, přátelé, trenér, zprávy a upozornění, která si zapneš.',
        'Kvůli bezpečnosti (oprávněný zájem, čl. 6 odst. 1 písm. f GDPR): ochrana proti robotům a zneužití, omezení počtu pokusů, řešení nahlášení a obrana právních nároků. Proti tomuto použití můžeš podat námitku.',
        'Protože nám to ukládá zákon (čl. 6 odst. 1 písm. c GDPR): vyřízení oznámení o nezákonném obsahu, žádostí úřadů a tvých žádostí podle GDPR.',
        'Deník regenerace jen s výslovným souhlasem (čl. 9 odst. 2 písm. a GDPR): vypočítá připravenost k tréninku. Trenér ho uvidí, jen když to zvlášť povolíš. Souhlas odvoláš v deníku, záznamy se tím smažou.',
        'O tobě nerozhoduje počítač sám. Jediný automatický krok je dočasné skrytí videa po pěti nahlášeních různých lidí, potom ho posoudí člověk.',
      ],
    },
    {
      h: '4. Věk',
      p: [
        'Aplikace je v Česku od 15 let (§ 7 zákona č. 110/2019 Sb.) a na Slovensku i jinde od 16 let (čl. 8 GDPR). Kontrolujeme to podle země a data narození, které zadáš při registraci. Mladší si účet nezaloží, ani když rodiče souhlasí.',
        'Do 18 let je tvůj profil na začátku skrytý a psát ti můžou jen přátelé a tvůj trenér. Připojit se můžeš jen k trenérovi ze svého klubu.',
        'Když zjistíme, že účet patří někomu mladšímu, omezíme ho nebo smažeme.',
      ],
    },
    {
      h: '5. Kdo tvoje údaje uvidí',
      p: [
        'Ostatní přihlášení: jméno, fotku, klub, kategorii a osobáky, když máš veřejný profil, a videa, která dáš do výzvy. Tréninkové osobáky uvidí jen tehdy, když to povolíš. Bez účtu nejsou v aplikaci vidět žádní lidé ani videa.',
        'Skrytý profil uvidí jen přátelé, lidé, kterým pošleš žádost o přátelství, tvůj trenér nebo svěřenci, lidé, se kterými si píšeš, a správce.',
        'Přátelé uvidí i historii závodů. Tělesnou hmotnost a Sinclair uvidí jen tehdy, když to povolíš.',
        'Trenér, ke kterému se připojíš: deník tréninků, maxima, plány, výsledky závodů a tréninková videa. Hmotnost a regeneraci jen se zvláštním souhlasem. Spojení zrušíš v Nastavení → Moji trenéři.',
        'Dodavatelé, kteří pro nás údaje zpracovávají: Supabase (databáze, přihlášení, fotky; servery v Irsku), Cloudflare (webová verze, videa, šifrované zálohy databáze a ochrana proti robotům), GitHub (sestavení webové verze, její stará adresa a spouštění záloh), Resend (e-maily s potvrzením účtu a obnovou hesla) a Expo (doručení upozornění v mobilní aplikaci). Údaje smějí použít jen podle našich pokynů a na základě smlouvy o zpracování.',
        'Když při registraci, obnově nebo změně odešleš nové heslo, zařízení ověří, jestli se objevilo ve známých únicích. Službě Have I Been Pwned pošle prvních pět znaků otisku hesla. Služba při spojení vidí IP adresu. Nedostane tvoje heslo, celý otisk ani e-mail. Porovnání proběhne v zařízení.',
        'Upozornění na zprávu obsahuje jméno odesílatele a začátek zprávy a prochází přes Apple, Google nebo výrobce prohlížeče. Upozornění na zprávy vypneš v Nastavení.',
        'Úřadům údaje předáme, jen když nám to ukládá zákon.',
      ],
    },
    {
      h: '6. Předávání mimo Evropskou unii',
      p: [
        'Databáze a fotky jsou v Irsku. Někteří dodavatelé sídlí mimo EU (USA, Singapur) a můžou odtud zajišťovat podporu nebo doručení. Údaje pak chrání standardní smluvní doložky, případně rozhodnutí Evropské komise o odpovídající ochraně (rámec EU a USA pro ochranu osobních údajů), pokud je dodavatel certifikovaný. Kopii záruk ti na požádání pošleme.',
      ],
    },
    {
      h: '7. Jak dlouho údaje máme',
      p: [
        'Účet a jeho obsah: dokud účet nesmažeš. Po smazání zmizí z databáze hned, soubory s fotkami a videi obvykle do hodiny a nejpozději do 30 dnů. V šifrovaných zálohách databáze zůstane nejdéle 30 dnů, pak se záloha smaže.',
        'Tréninky z doby, kdy šlo Zvedej používat bez registrace: když si k nim nezaložíš účet, po 90 dnech bez zápisu se smažou samy.',
        'Vyřízená nahlášení, oznámení o zásahu a odvolání: 1 rok. Déle jen kvůli probíhajícímu sporu nebo úřadu.',
        'Identifikátor zařízení pro upozornění: do odhlášení, nejdéle 180 dní bez použití.',
        'Hlášení chyby: 30 dní. Záznam pro omezení počtu pokusů (který účet, jaká akce a kdy): nejdéle 3 dny.',
      ],
    },
    {
      h: '8. Tvoje práva',
      p: [
        'Můžeš chtít přístup k údajům, jejich opravu, výmaz, omezení a přenos, podat námitku a kdykoli odvolat souhlas. Odvolání neruší to, co proběhlo předtím.',
        'Nejrychleji to jde v aplikaci: Nastavení → Stáhnout všechna moje data a Nastavení → Smazat účet. Na e-mail odpovíme nejpozději do měsíce.',
        'Stížnost můžeš podat u Úřadu pro ochranu osobních údajů, uoou.gov.cz, na Slovensku u Úradu na ochranu osobných údajov, dataprotection.gov.sk.',
      ],
    },
    {
      h: '9. Co ukládáme v zařízení',
      p: [
        'Jen to, bez čeho aplikace nefunguje: přihlášení, nastavení, rozpracovaný trénink, data pro práci bez signálu a soubory webové verze. Na tohle úložiště zákon souhlas nevyžaduje (§ 89 odst. 3 zákona č. 127/2005 Sb.). Reklamní ani sledovací cookies nepoužíváme.',
        'U přihlášení a u formuláře pro nahlášení obsahu ověřuje Cloudflare Turnstile, že nejsi robot. Vyhodnotí k tomu technické údaje prohlížeče a IP adresu.',
        'Odhlášením se tvoje data z tohoto zařízení smažou, na serveru zůstanou.',
      ],
    },
    {
      h: '10. E-maily a změny',
      p: [
        'Posíláme jen nutné e-maily: potvrzení registrace, obnovu hesla, změnu e-mailu a vyřízení nahlášení. Reklamu neposíláme.',
        'Když tenhle text podstatně změníme, dáme ti vědět v aplikaci dřív, než změna začne platit.',
      ],
    },
  ],
  terms: [
    {
      h: '1. O co jde',
      p: [
        `Aplikaci Zvedej provozuje ${op}. Registrací s námi uzavíráš smlouvu o jejím používání podle těchto podmínek. Aplikace je zdarma a nic v ní neplatíš.`,
        'Je pro vzpěrače a trenéry, v Česku od 15 let, na Slovensku a jinde od 16 let. Kdo je mladší, nesmí si účet založit ani aplikaci používat.',
        'Zvedej není oficiální aplikace Českého svazu vzpírání. Závody a novinky přebíráme z veřejných kanálů webu vzpirani.cz s odkazem na zdroj.',
      ],
    },
    {
      h: '2. Účet',
      p: [
        'Uváděj pravdivé údaje, hlavně datum narození. Účet je jen tvůj, heslo nikomu nedávej.',
        'Účet smažeš kdykoli v Nastavení → Smazat účet. Tím smlouva končí.',
      ],
    },
    {
      h: '3. Tvůj obsah',
      p: [
        'Za videa, popisky, profil a zprávy odpovídáš ty. Nahrávej jen to, k čemu máš práva: pozor na hudbu a na lidi, kteří jsou ve videu poznat a nesouhlasili s tím.',
        'Obsah zůstává tvůj. Dáváš nám jen bezplatné nevýhradní svolení uložit ho, technicky upravit (třeba zmenšit) a ukazovat v aplikaci lidem, kterým ho zpřístupníš. Svolení končí smazáním obsahu nebo účtu. Do reklamy ani mimo aplikaci ho bez tvého dalšího souhlasu nepoužijeme.',
        'Platí Pravidla komunity a výzvy, najdeš je v Nastavení.',
      ],
    },
    {
      h: '4. Nahlášení, zásahy a odvolání',
      p: [
        'Video, zprávu nebo uživatele nahlásíš přímo v aplikaci a kohokoli můžeš zablokovat. Nahlášení čte člověk.',
        'Obsah, který porušuje pravidla nebo zákon, můžeme skrýt nebo smazat, při závažném nebo opakovaném porušení i zablokovat účet. Video, které nahlásí pět různých lidí, se automaticky skryje, než ho posoudíme.',
        'O zásahu ti dáme vědět v aplikaci i s důvodem. Do 6 měsíců můžeš v aplikaci požádat o přezkum, rozhodne o něm člověk. Pořád se můžeš obrátit i na soud.',
        `Nezákonný obsah může nahlásit kdokoli i bez účtu: ${reportUrl}, v aplikaci Nastavení → Nahlásit nezákonný obsah, nebo e-mailem. Přijetí potvrdíme a napíšeme, jak jsme rozhodli.`,
        `Kontaktní místo pro uživatele i úřady podle nařízení o digitálních službách: ${email}.`,
      ],
    },
    {
      h: '5. Co vidíš jako první',
      p: [
        'Videa ve výzvě jdou náhodně, podle data nebo podle lajků, pořadí si vybíráš sám. Žádné video nejde upřednostnit za peníze.',
      ],
    },
    {
      h: '6. Zdraví a bezpečnost',
      p: [
        'Plány, procenta a připravenost jsou jen pomůcka. Nenahrazují trenéra ani lékaře. S bolestí, po zranění nebo se zdravotními potížemi se nejdřív poraď s lékařem.',
        'Lajky ve výzvě nejsou důvod zvedat víc, než bezpečně zvládneš.',
      ],
    },
    {
      h: '7. Odpovědnost a dostupnost',
      p: [
        'Snažíme se, aby aplikace běžela spolehlivě, ale výpadky slíbit nemůžeme. Důležitá data si občas stáhni v Nastavení.',
        'Neodpovídáme za obsah ostatních uživatelů a za správnost údajů převzatých z webu svazu. Tvoje zákonná práva spotřebitele a naše odpovědnost za úmyslnou škodu, hrubou nedbalost a škodu na zdraví tím nejsou dotčené.',
        'Podmínky můžeme změnit, když se změní aplikace nebo zákon. Dáme ti vědět v aplikaci předem. Když nebudeš souhlasit, můžeš účet smazat a data si stáhnout.',
      ],
    },
    {
      h: '8. Závěr',
      p: [
        'Platí české právo. Jako spotřebiteli ti zůstává i ochrana podle práva země, kde bydlíš. Spor můžeš řešit u České obchodní inspekce, coi.gov.cz.',
      ],
    },
  ],
  rules: [
    {
      h: 'Jak se k sobě chováme',
      p: [
        'Fandíme si. Kritika techniky je v pořádku, urážky, šikana, výhrůžky a nenávist ne.',
        'Zakázané je všechno sexuální nebo násilné, obsah ohrožující děti, spam a reklama, podvody, vydávání se za někoho jiného, zveřejňování cizích soukromých údajů a propagace dopingu.',
        'Video s někým jiným, hlavně s dítětem, nahraj jen se souhlasem, u dítěte se souhlasem rodiče.',
      ],
    },
    {
      h: 'Výzva Vzpěrač měsíce',
      p: [
        'Každý měsíc 1. dne zveřejníme téma. Každý může nahrát jedno video, nejdéle 60 sekund, a musí v něm být ty a tvůj vlastní pokus.',
        'Ostatní dávají lajky, vlastnímu videu lajk dát nejde. Vyhrává video s nejvíc lajky na konci měsíce podle pražského času. Při shodě vyhrává dřív nahrané video.',
        'Vítěz získá místo v Síni vítězů. Nakupování lajků, falešné účty nebo cizí video znamenají vyřazení. Když se to ukáže později, vítěze přepočítáme.',
      ],
    },
    {
      h: 'Bezpečnost je víc než výhra',
      p: [
        'Zvedej jen váhy, které bezpečně zvládáš, na vhodném místě a s volným prostorem kolem činky. Těžké pokusy zkoušej s trenérem nebo s někým zkušeným.',
        'Video s pokusem, který zjevně ohrožuje tebe nebo ostatní, skryjeme, i když má hodně lajků.',
      ],
    },
    {
      h: 'Když něco není v pořádku',
      p: [
        'Podrž zprávu, nebo otevři nabídku u videa či profilu a vyber Nahlásit. Člověka můžeš zároveň zablokovat, nedozví se to.',
        'Když je někdo v bezprostředním ohrožení, volej 112. Dětem a dospívajícím pomáhá Linka bezpečí na čísle 116 111.',
      ],
    },
  ],
  deletion: [
    {
      h: 'Smazání v aplikaci nebo na webu',
      p: [
        'Přihlas se, otevři Nastavení → Smazat účet a potvrď to heslem. Funguje to v telefonu i ve webové verzi aplikace Zvedej, nic instalovat nemusíš.',
        'Data si můžeš předtím stáhnout: Nastavení → Stáhnout všechna moje data. Smazání nejde vrátit.',
      ],
    },
    {
      h: 'Když se nemůžeš přihlásit',
      p: [
        `Napiš na ${email} z adresy, kterou máš u účtu, a do předmětu dej „Smazání účtu“. Ověříme, že jsi to ty, a účet smažeme nejpozději do měsíce. Stejně můžeš požádat jen o smazání části dat.`,
      ],
    },
    {
      h: 'Co se smaže a co zůstane',
      p: [
        'Smaže se účet, profil, tréninky, regenerace, závody, videa, fotky, lajky, zprávy, přátelství a upozornění. Databáze hned, soubory nejpozději do 30 dnů.',
        'Až 1 rok zůstanou jen vyřízená nahlášení a rozhodnutí o nich, kvůli bezpečnosti a případným sporům.',
      ],
    },
  ],
  contact: [
    { h: 'Provozovatel', p: [op] },
    {
      h: 'Kam napsat',
      p: [
        `Pomoc s aplikací a osobní údaje: ${email}. Odpovídáme česky, slovensky a anglicky, na žádosti o osobních údajích nejpozději do měsíce.`,
        `Stejná adresa je kontaktní místo pro uživatele a pro úřady členských států, Evropskou komisi a Evropský sbor pro digitální služby (čl. 11 a 12 nařízení (EU) 2022/2065).`,
        `Nezákonný obsah nahlásíš i bez účtu: ${reportUrl}.`,
      ],
    },
    {
      h: 'Dozor a stížnosti',
      p: [
        'Osobní údaje: Úřad pro ochranu osobních údajů, uoou.gov.cz. Na Slovensku Úrad na ochranu osobných údajov, dataprotection.gov.sk.',
        'Digitální služby: Český telekomunikační úřad, ctu.gov.cz. Spotřebitelské spory: Česká obchodní inspekce, coi.gov.cz.',
      ],
    },
    {
      h: 'Upozornění',
      p: ['Zvedej není oficiální aplikace Českého svazu vzpírání.'],
    },
  ],
});
