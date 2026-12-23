import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';
import { installNotificationHandler } from './push';

/**
 * Oznámení o konci pauzy (zobrazí se i na zamčené obrazovce).
 * Má tlačítka „Odškrtnout nástup“ a „+30 s“ – akce zpracuje <RestNotificationBridge />.
 * Oznámení se samo zrcadlí na Apple Watch i Wear OS (i s tlačítky), takže pauzu
 * jde ovládat z hodinek bez otevření telefonu.
 * Na webu (PWA) se nepoužívá.
 */
export const REST_CATEGORY = 'REST';
export const ACTION_DONE = 'DONE';
/** prodloužení pauzy o 30 s (např. z hodinek) */
export const ACTION_EXTEND = 'EXTEND30';

const CHANNEL_END = 'rest-end';
const CHANNEL_ONGOING = 'rest-ongoing';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';
let ready = false;

export async function setupRestNotifications(actionTitle: string, extendTitle: string, names: { end: string; ongoing: string }) {
  if (!supported || ready) return ready;
  try {
    // ve spuštěné aplikaci pauzu ukazuje přímo obrazovka tréninku (ostatní oznámení jako banner)
    installNotificationHandler();
    if (Platform.OS === 'android') {
      // konec pauzy zní jako každé jiné oznámení telefonu, trvalé oznámení během pauzy je tiché
      await Notifications.setNotificationChannelAsync(CHANNEL_END, {
        name: names.end,
        importance: AndroidImportance.HIGH,
        lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      });
      await Notifications.setNotificationChannelAsync(CHANNEL_ONGOING, {
        name: names.ongoing,
        importance: AndroidImportance.HIGH,
        sound: null,
        lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      });
    }
    await Notifications.setNotificationCategoryAsync(REST_CATEGORY, [
      { identifier: ACTION_DONE, buttonTitle: actionTitle, options: { opensAppToForeground: false } },
      { identifier: ACTION_EXTEND, buttonTitle: extendTitle, options: { opensAppToForeground: false } },
    ]);
    ready = true;
  } catch {
    ready = false;
  }
  return ready;
}

export async function ensureNotificationPermission() {
  if (!supported) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

export interface RestNotificationData {
  exerciseId: string;
  /** id cviku v rozpracovaném tréninku */
  loggedExId: string;
  setIndex: number;
}

/** Naplánuje oznámení na konec pauzy. Vrací id pro pozdější zrušení. */
export async function scheduleRestEnd(opts: {
  seconds: number;
  title: string;
  body: string;
  data: RestNotificationData;
}) {
  if (!supported || !ready || opts.seconds < 1) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title,
        body: opts.body,
        categoryIdentifier: REST_CATEGORY,
        sound: true,
        data: opts.data as unknown as Record<string, unknown>,
        interruptionLevel: 'timeSensitive',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.round(opts.seconds),
        channelId: CHANNEL_END,
      },
    });
  } catch {
    return null;
  }
}

export async function cancelRestNotification(id: string | null) {
  if (!supported || !id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {}
}

export { Notifications };

const ONGOING_ID = 'rest-ongoing';

/**
 * Android: trvalé oznámení po dobu pauzy (viditelné na zamčené obrazovce)
 * s tlačítkem „Odškrtnout nástup“. Na iOS tuto roli plní Live Activity.
 */
export async function showRestOngoing(opts: { title: string; body: string; data: RestNotificationData }) {
  if (Platform.OS !== 'android' || !ready) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ONGOING_ID,
      content: {
        title: opts.title,
        body: opts.body,
        categoryIdentifier: REST_CATEGORY,
        sticky: true,
        autoDismiss: false,
        sound: false,
        data: opts.data as unknown as Record<string, unknown>,
      },
      trigger: { channelId: CHANNEL_ONGOING } as Notifications.NotificationTriggerInput,
    });
  } catch {}
}

export async function hideRestOngoing() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.dismissNotificationAsync(ONGOING_ID);
  } catch {}
}
