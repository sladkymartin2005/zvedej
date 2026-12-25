import { router } from 'expo-router';
import { useEffect } from 'react';
import { notify, toast } from '../lib/dialog';
import { emailLink } from '../lib/emailLink';
import { useAuth } from '../providers/AuthProvider';
import { useSettings } from '../providers/SettingsProvider';

let told = false;

/** Odkazy z e-mailů: po „obnovit heslo“ se zeptá na nové, u prošlého odkazu a změny e-mailu řekne, co dál. */
export function EmailLinkGate() {
  const { session } = useAuth();
  const { t } = useSettings();
  const recovery = !!session?.recovery;

  useEffect(() => {
    if (recovery) router.push('/set-password');
  }, [recovery]);
  useEffect(() => {
    if (!emailLink || told) return;
    told = true;
    if (emailLink === 'expired') notify(t('auth.linkExpired'));
    else if (emailLink === 'other-mailbox') notify(t('auth.linkOther'));
    else if (emailLink.emailChanged) toast(t('auth.emailChanged'));
  }, [t]);
  return null;
}
