/* Zvedej – service worker: aplikace se otevře i bez signálu (posilovna).
 * Stránka: nejdřív síť, bez signálu uložená verze. Soubory aplikace (s otiskem v názvu): z mezipaměti.
 * Požadavky na server (Supabase, feedy) jdou vždy do sítě – tréninky se bez signálu ukládají v aplikaci. */
const CACHE = 'zvedej-f9a477d3a4';
const SHELL = ['./', './manifest.json', './logo192.png', './logo512.png', './apple-touch-icon.png'];

const BASE = new URL('./', self.location.href).pathname;

// Jen statické zdroje této aplikace. Na GitHub Pages sdílíme původ s dalšími projekty.
function asset(input) {
  if (typeof input !== 'string' || input.length > 2000) return null;
  try {
    const u = new URL(input, self.location.href);
    if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE) || u.username || u.password || u.hash) return null;
    const path = u.pathname.slice(BASE.length);
    if (/^pwa-[a-z]+\.js$/.test(path) && /^\?r=\d+$/.test(u.search)) u.search = '';
    if (u.search) return null;
    return /^(?:(?:_expo\/static|assets)\/.+|(?:logo192|logo512|apple-touch-icon)\.png|manifest\.json|pwa-[a-z]+\.js)?$/.test(path) ? u.href : null;
  } catch {
    return null;
  }
}

function cacheable(res) {
  return res.status === 200 && !res.redirected && res.type === 'basic' &&
    !/(?:no-store|private)/i.test(res.headers.get('cache-control') || '');
}

// při instalaci uložíme celou aplikaci (seznam vytváří scripts/sw-manifest.mjs při sestavení)
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        let files = SHELL;
        try {
          const r = await fetch('./sw-assets.json', { cache: 'no-store' });
          if (r.ok) files = (await r.json()).files || SHELL;
        } catch (err) {}
        // po jednom – jeden chybějící soubor nesmí zastavit celé uložení
        await Promise.all(files.map(asset).filter(Boolean).map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload', redirect: 'error' });
            if (cacheable(res)) await c.put(url, res);
          } catch {}
        }));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => /^zvedej-(?:v\d+|[0-9a-f]{10})$/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// stránka po spuštění pošle seznam souborů, které už načetla (balík aplikace, písma, ikony)
// – uložíme je, aby se aplikace příště otevřela i bez signálu
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'cache-urls' || !Array.isArray(d.urls) || !assetClient(e.source)) return;
  const urls = [...new Set(d.urls.slice(0, 256).map(asset).filter(Boolean))];
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(urls.map(async (url) => {
    try {
      if (await c.match(url)) return;
      const res = await fetch(url, { redirect: 'error' });
      if (cacheable(res)) await c.put(url, res);
    } catch {}
  }))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // blob:/data: (vybraná fotka či video před nahráním) nechat prohlížeči – v Safari by jinak selhalo „Load failed“
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE) || req.headers.has('authorization')) return;
  const cache = caches.open(CACHE);
  if (req.mode === 'navigate') {
    // Pozvánku, citlivé parametry ani obsah jiné stránky nikdy neukládat pod úvodní adresou.
    e.respondWith(fetch(req).then((res) => {
      if (url.pathname === BASE && !url.search && cacheable(res) && /^text\/html/i.test(res.headers.get('content-type') || '')) {
        const copy = res.clone();
        e.waitUntil(cache.then((c) => c.put('./', copy)).catch(() => {}));
      }
      return res;
    }).catch(() => cache.then((c) => c.match('./'))));
    return;
  }
  const key = asset(req.url);
  if (!key || req.headers.has('range')) return;
  e.respondWith(cache.then(async (c) => {
    const hit = await c.match(key);
    if (hit) return hit;
    const res = await fetch(req);
    if (cacheable(res)) e.waitUntil(c.put(key, res.clone()).catch(() => {}));
    return res;
  }));
});

/* ------------------------------ Oznámení (Web Push) ------------------------------ */
// Posílá je Edge Function web-push: { title, body, url, tag }. Na iPhonu jen u aplikace přidané na plochu.

function assetClient(client) {
  if (!client || !client.url) return false;
  const u = new URL(client.url);
  return u.origin === self.location.origin && u.pathname.startsWith(BASE);
}

// jen vnitřní cesty aplikace (stejné pravidlo jako src/lib/safePath.ts)
function safePath(url) {
  return typeof url === 'string' && url.length <= 300 && /^\/(?:(?:svaz|training|plans|team|friends|messages)|(?:chat|log|user|team)\/[\w-]+|team\/log\?athlete=[\w-]+&log=[\w-]+)?$/.test(url) ? url : '/';
}

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = { body: e.data ? e.data.text() : '' };
  }
  if (!d || typeof d !== 'object') d = {};
  e.waitUntil(
    self.registration.showNotification(d.title || 'Zvedej', {
      body: d.body || '',
      icon: BASE + 'logo192.png',
      badge: BASE + 'logo192.png',
      // stejný druh se nahradí (např. víc zpráv za sebou), ale upozorní znovu
      tag: d.tag ? 'zvedej-' + d.tag + '-' + safePath(d.url) : undefined,
      renotify: !!d.tag,
      data: { url: safePath(d.url) },
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = safePath(e.notification.data && e.notification.data.url);
  // „/“ otevírá Tréninky, odpočet do závodu (server ho posílá s „/“) patří na Svaz
  const path = url === '/' ? '/svaz' : url;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find(assetClient);
      if (open) {
        // aplikace běží: přepne obrazovku sama (bez znovunačtení)
        open.postMessage({ type: 'open-url', url: path });
        return open.focus();
      }
      return self.clients.openWindow(BASE.replace(/\/$/, '') + path);
    }),
  );
});
