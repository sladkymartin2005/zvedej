import { Redirect } from 'expo-router';

/** Přátelé jsou v jednom seznamu se zprávami. Adresa zůstává kvůli upozorněním, která na ni odkazují. */
export default function FriendsScreen() {
  return <Redirect href="/messages" />;
}
