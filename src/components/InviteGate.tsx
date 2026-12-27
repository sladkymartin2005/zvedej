import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { dropInvite, invitedBy, keepInvite, pendingInvite, settleStartInvite } from '../lib/invite';
import { useAuth } from '../providers/AuthProvider';

/** Pozvánka od trenéra počká na přihlášení a pak se sama otevře. Schovat se musí hned, ne až po úvodní obrazovce. */
export function InviteGate({ splashDone }: { splashDone: boolean }) {
  const { session } = useAuth();
  // kdo dřív začal bez registrace, má nejdřív založit účet, pozvánka na něj počká
  const signedIn = !!session && !session.isAnonymous;
  // po odkazu „obnovit heslo“ má přednost nové heslo
  const canOpen = splashDone && signedIn && !session.recovery;

  useEffect(() => {
    let alive = true;
    (async () => {
      await settleStartInvite(signedIn);
      const coachId = canOpen ? await pendingInvite() : null;
      if (!coachId || !alive) return;
      await dropInvite();
      router.push(`/join/${coachId}`);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [signedIn, canOpen]);

  // odkaz otevřený z telefonu do běžící aplikace, když ještě nikdo není přihlášený
  useEffect(() => {
    if (signedIn) return;
    const sub = Linking.addEventListener('url', ({ url }) => {
      const coachId = invitedBy(url);
      if (coachId) keepInvite(coachId).catch(() => {});
    });
    return () => sub.remove();
  }, [signedIn]);
  return null;
}
