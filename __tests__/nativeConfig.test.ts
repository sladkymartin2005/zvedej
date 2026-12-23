import { describe, expect, it } from '@jest/globals';
import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');
const expo = JSON.parse(readFileSync(path.join(root, 'app.json'), 'utf8')).expo;

/** Důvody z PrivacyInfo.xcprivacy: { kategorie: [kódy] } */
function reasons(xml: string) {
  const out: Record<string, string[]> = {};
  let category = '';
  for (const [, value] of xml.matchAll(/<string>([^<]+)<\/string>/g)) {
    if (value.startsWith('NSPrivacyAccessedAPICategory')) category = value;
    else if (/^[0-9A-Z]{4}\.\d$/.test(value)) out[category] = [...(out[category] ?? []), value];
  }
  return out;
}

describe('Nastavení nativní aplikace pro obchody', () => {
  it('iOS uvádí každou kategorii API, na kterou sahají použité knihovny (Apple čte jen soubor aplikace)', () => {
    const declared: Record<string, string[]> = Object.fromEntries(
      (expo.ios.privacyManifests?.NSPrivacyAccessedAPITypes ?? []).map(
        (x: { NSPrivacyAccessedAPIType: string; NSPrivacyAccessedAPITypeReasons: string[] }) => [
          x.NSPrivacyAccessedAPIType,
          x.NSPrivacyAccessedAPITypeReasons,
        ],
      ),
    );
    const files = globSync(
      ['node_modules/*/{ios,apple}/PrivacyInfo.xcprivacy', 'node_modules/@*/*/ios/PrivacyInfo.xcprivacy', 'node_modules/react-native/{React,ReactCommon,third-party-podspecs}/**/PrivacyInfo.xcprivacy'],
      { cwd: root },
    );
    expect(files.length).toBeGreaterThan(5);
    const missing = files.flatMap((f) =>
      Object.entries(reasons(readFileSync(path.join(root, f), 'utf8'))).flatMap(([cat, codes]) =>
        codes.some((c) => declared[cat]?.includes(c)) ? [] : [`${cat} ${codes.join(', ')} (${f})`],
      ),
    );
    expect(missing).toEqual([]);
    expect(expo.ios.privacyManifests.NSPrivacyTracking).toBe(false);
  });

  it('žádosti o povolení jsou ve všech jazycích aplikace', () => {
    for (const lang of ['cs', 'sk', 'en']) {
      const file = path.join(root, expo.locales?.[lang] ?? 'chybí');
      expect(existsSync(file)).toBe(true);
      const { ios } = JSON.parse(readFileSync(file, 'utf8'));
      for (const key of ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription']) {
        expect(ios[key]).toMatch(/^Zvedej .{20,}\.$/);
        expect(ios[key]).not.toContain('(');
      }
    }
  });

  it('tréninky, regenerace a přihlášení nejdou do zálohy telefonu na Disku Google', () => {
    expect(expo.android.allowBackup).toBe(false);
    expect(expo.android.blockedPermissions).toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });
});
