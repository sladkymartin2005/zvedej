import { registerDevice, requestNotificationPermission } from '../lib/push';
import { useSettings } from '../providers/SettingsProvider';

/** Vyžádá povolení upozornění a přihlásí zařízení. Volat přímo z klepnutí, Safari se jinak nezeptá. */
export function useEnablePush() {
  const { t, settings } = useSettings();
  return async () => {
    const names = { social: t('push.channelSocial'), reminders: t('push.channelReminders') };
    const ok = await requestNotificationPermission(names);
    const prefs = { coach: settings.notifyCoach, messages: settings.notifyMessages, messageText: settings.notifyMessageText };
    if (ok) await registerDevice(settings.lang, prefs, names);
    return ok;
  };
}
