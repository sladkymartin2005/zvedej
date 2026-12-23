import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { TURNSTILE_SITE_KEY } from '../lib/config';
import { useSettings } from '../providers/SettingsProvider';

type Turnstile = { render: (el: HTMLElement, opts: Record<string, unknown>) => string; remove: (id: string) => void };
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<void> | null = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        // výpadek sítě: příště se zkusí stáhnout znovu, jinak by nešlo přihlásit bez obnovení stránky
        s.remove();
        loading = null;
        reject(new Error('turnstile'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** Po výpadku se skript zkusí stáhnout znovu, dokud je formulář otevřený. */
const RETRY_MS = 4000;

/**
 * Ochrana proti robotům (Cloudflare Turnstile) ve webové verzi. Bez klíče se nic nezobrazí.
 * Skript třetí strany se stahuje až s formulářem, který ho potřebuje – ne každému při startu aplikace.
 */
export function Captcha({ onToken }: { onToken: (token: string | null) => void }) {
  const { settings, isDark } = useSettings();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const cb = useRef(onToken);
  useEffect(() => {
    cb.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let id: string | null = null;
    let alive = true;
    let retry: ReturnType<typeof setTimeout>;
    const start = () => loadScript()
      .then(() => {
        const el = box.current as unknown as HTMLElement | null;
        if (!alive || !el || !window.turnstile) return;
        id = window.turnstile.render(el, {
          sitekey: TURNSTILE_SITE_KEY,
          language: settings.lang,
          theme: isDark ? 'dark' : 'light',
          // políčko se ukáže jen tehdy, když Cloudflare opravdu potřebuje zásah člověka; jinak ověří na pozadí
          appearance: 'interaction-only',
          callback: (t: string) => cb.current(t),
          'expired-callback': () => cb.current(null),
          'error-callback': () => cb.current(null),
        });
      })
      .catch(() => {
        cb.current(null);
        if (alive) retry = setTimeout(start, RETRY_MS);
      });
    start();
    return () => {
      alive = false;
      clearTimeout(retry);
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, [settings.lang, isDark]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <View ref={box} style={{ alignItems: 'center' }} />;
}

export const captchaRequired = !!TURNSTILE_SITE_KEY;
