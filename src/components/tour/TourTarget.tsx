import React, { useEffect, useRef } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { registerTarget } from '../../lib/tour';

/** na webu by se `collapsable` propsal do HTML jako neplatný atribut (varování Reactu) */
const NOT_COLLAPSABLE = Platform.OS === 'web' ? undefined : false;

/** Obal prvku, který umí prohlídka zvýraznit. */
export function TourTarget({ id, children, style }: { id: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => registerTarget(id, ref), [id]);
  return (
    <View ref={ref} collapsable={NOT_COLLAPSABLE} style={style}>
      {children}
    </View>
  );
}
