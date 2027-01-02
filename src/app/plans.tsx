import { Redirect } from 'expo-router';

/** Plány jsou záložka v Trénincích. Stará adresa zůstává kvůli uloženým odkazům. */
export default function PlansRedirect() {
  return <Redirect href="/training?tab=plans" />;
}
