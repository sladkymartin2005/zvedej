import { Platform, View, type Insets } from 'react-native';

/**
 * Web vlastnost hitSlop nezná, malé ikony by tam měly dotykovou plochu jen podle své velikosti.
 * Neviditelná vrstva uvnitř tlačítka ji zvětší stejně, jako to v aplikaci dělá hitSlop.
 */
export function HitArea({ slop }: { slop: number | Insets }) {
  if (Platform.OS !== 'web') return null;
  const s = typeof slop === 'number' ? { top: slop, right: slop, bottom: slop, left: slop } : slop;
  return (
    <View
      aria-hidden
      style={{ position: 'absolute', top: -(s.top ?? 0), right: -(s.right ?? 0), bottom: -(s.bottom ?? 0), left: -(s.left ?? 0) }}
    />
  );
}
