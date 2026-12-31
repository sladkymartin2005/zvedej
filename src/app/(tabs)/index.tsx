import { Redirect } from 'expo-router';

/** Aplikace se otevírá na Trénincích, adresa `/` jen přesměruje. Svaz má vlastní adresu `/svaz`. */
export default function Launch() {
  return <Redirect href="/training" />;
}
