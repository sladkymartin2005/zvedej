// Úpravy pro aplikaci na ploše iPhonu, kontrola nové verze a service worker. Načítá se na konci <body>.
// kořen webu podle adresy tohoto souboru: / na vlastní doméně, /zvedej/ na GitHub Pages
var BASE = new URL('./', document.currentScript.src).pathname;
// starší iOS nezná display-mode: standalone – rozpoznáme aplikaci na ploše podle navigator.standalone
if (window.navigator.standalone) document.documentElement.classList.add('ios-pwa');
// Některé iPhony (např. iPhone 8) i se 100vh počítají výšku aplikace na ploše bez stavového řádku –
// dole pak zůstane bílá lišta. Pokud okno zabírá celou šířku displeje, natáhneme ho na celou výšku displeje.
(function () {
  var standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (!standalone || !window.screen || !window.__zvedejTranslucent) return;
  var fit = function () {
    var portrait = window.innerHeight >= window.innerWidth;
    var sw = portrait ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    var sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    var h = window.innerWidth === sw ? Math.max(window.innerHeight, sh) : window.innerHeight;
    var v = h + 'px';
    document.documentElement.style.height = v;
    document.body.style.height = v;
    var root = document.getElementById('root');
    if (root) root.style.height = v;
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
})();
// iPhony s tlačítkem (8, SE) mají neprůhledný stavový řádek: aplikace začíná až pod ním, ale 100vh někdy vyjde
// na celý displej. Spodek (psací pole v chatu, lišta) by pak byl o výšku řádku pod okrajem – výšku proto zkrátíme.
(function () {
  if (!window.navigator.standalone || !window.screen || window.__zvedejTranslucent) return;
  var STATUS_BAR = 20;
  // starší instalace může mít řádek průhledný (stránka začíná pod hodinami) – tam se výška nezkracuje
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top)';
  document.body.appendChild(probe);
  var fit = function () {
    var a = document.activeElement;
    // s otevřenou klávesnicí se výška nemění, přepočítá se po zavření
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    var overlaid = parseFloat(getComputedStyle(probe).paddingTop) > 0;
    var portrait = window.innerHeight >= window.innerWidth;
    var full = Math.max(screen.width, screen.height);
    var v = portrait && !overlaid ? Math.min(window.innerHeight, full - STATUS_BAR) + 'px' : '';
    [document.documentElement, document.body, document.getElementById('root')].forEach(function (el) {
      if (el) el.style.height = v;
    });
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
  document.addEventListener('focusout', function () { setTimeout(fit, 400); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(fit, 100); });
})();
// ovládání klávesnicí: rámeček ukáže, kde zrovna jsem, ale po klepnutí prstem nebo myší nepřekáží
(function () {
  var root = document.documentElement;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab' || e.key.indexOf('Arrow') === 0) root.classList.add('keys');
    // mezerník: prohlížeč ji u vlastních přepínačů a záložek neumí
    var el = e.target;
    if (e.key === ' ' && el && el.getAttribute && el.tagName !== 'INPUT' && /^(switch|checkbox|radio|tab)$/.test(el.getAttribute('role') || '')) {
      e.preventDefault();
      el.click();
    }
  }, true);
  document.addEventListener('pointerdown', function () { root.classList.remove('keys'); }, true);
})();
// iOS Safari ignoruje user-scalable=no – zablokujeme gesto přiblížení dvěma prsty (pokud si ho uživatel nezapnul v Nastavení)
(function () {
  var zoom = function () { return document.documentElement.classList.contains('zoom'); };
  var block = function (e) { if (!zoom()) e.preventDefault(); };
  document.addEventListener('gesturestart', block, { passive: false });
  document.addEventListener('gesturechange', block, { passive: false });
  document.addEventListener('touchmove', function (e) { if (e.scale && e.scale !== 1) block(e); }, { passive: false });
  // iOS po zavření klávesnice nechá celou stránku posunutou nahoru – vrátíme ji zpět
  var reset = function () {
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
    if (document.body.scrollTop) document.body.scrollTop = 0;
    if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
  };
  document.addEventListener('focusout', function () { setTimeout(reset, 50); setTimeout(reset, 350); });
  window.addEventListener('scroll', function () { setTimeout(reset, 100); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { setTimeout(reset, 50); });
  window.addEventListener('orientationchange', function () { setTimeout(reset, 300); });
  // nová verze: při otevření aplikace zkontrolujeme, jestli na webu není novější sestavení
  var current = function () {
    var el = document.querySelector('script[src*="/entry-"]');
    return el ? el.getAttribute('src') : null;
  };
  var checkUpdate = function () {
    var mine = current();
    if (!mine || !window.fetch) return;
    fetch(BASE + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var m = html.match(/src="([^"]*\/entry-[^"]*)"/);
        // rozdělaný formulář, nahrávání videa ani psaní zprávy se obnovením nepřeruší; zkusí se příště
        var a = document.activeElement;
        var typing = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.value;
        if (m && m[1] !== mine && !window.__zvedejBusy && !typing) location.reload();
      })
      .catch(function () {});
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkUpdate(); });
  window.addEventListener('load', function () { setTimeout(checkUpdate, 4000); });
  // service worker: aplikace se otevře i bez signálu (v posilovně)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE }).catch(function () {});
      // soubory načtené před spuštěním service workeru (balík aplikace, písma) mu předáme k uložení
      var send = function () {
        navigator.serviceWorker.ready.then(function (reg) {
          if (!reg.active || !window.performance) return;
          var urls = performance.getEntriesByType('resource').map(function (r) { return r.name; });
          urls.push(location.origin + BASE);
          reg.active.postMessage({ type: 'cache-urls', urls: urls });
        });
      };
      setTimeout(send, 6000);
      setTimeout(send, 20000);
    });
  }
  // dvojité klepnutí neblokujeme v JS (rušilo by rychlá klepnutí na tlačítka) –
  // přiblížení dvojitým klepnutím vypíná CSS touch-action: manipulation
})();
