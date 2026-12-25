import { router } from 'expo-router';
import { useEffect } from 'react';
import { notify } from '../lib/dialog';
import { emailLink } from '../lib/emailLink';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';

let told = false;

/** Odkazy z e-mailů: po „obnovit heslo“ se zeptá na nové, u prošlého odkazu řekne, co dál. */
export function EmailLinkGate() {
  const { session } = useAuth();
  const { t } = useSettings();
  const recovery = !!session?.recovery;

  useEffect(() => {
    if (recovery) router.push('/set-password');
  }, [recovery]);
  useEffect(() => {
    if (emailLink !== 'expired' || told) return;
    told = true;
    notify(t('auth.linkExpired'));
  }, [t]);
  return null;
}
