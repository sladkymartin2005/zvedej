import React, { useLayoutEffect, useState } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { Glide } from '../lib/glide';
import { GlideView, type Track } from './GlideView';

// nový obsah se nejdřív ukáže celý a teprve pak starý zmizí, takže to, co mají společné, neproblikne
const ENTER: Track = { input: [0, 0.6], opacity: [0, 1] };
const LEAVE: Track = { input: [0.4, 1], opacity: [1, 0] };

/** Při změně `id` se starý obsah prolne do nového. Napoprvé (`first`) se obsah ukáže rovnou. */
export function Crossfade({
  id,
  children,
  ...rest
}: Omit<ViewProps, 'id' | 'children'> & { id: string; children: (id: string, first: boolean) => React.ReactNode }) {
  const [glide] = useState(() => new Glide(1, 0.005));
  const [shown, setShown] = useState<{ id: string; old: string | null; first: boolean }>({ id, old: null, first: true });
  if (shown.id !== id) setShown({ id, old: shown.id, first: false });

  useLayoutEffect(() => {
    if (shown.old === null) return;
    glide.set(0);
    glide.to(1, { response: 0.28, fade: true, onEnd: () => setShown((s) => ({ ...s, old: null })) });
  }, [glide, shown]);

  return (
    <View {...rest}>
      {shown.old !== null && (
        <GlideView key={shown.old} glide={glide} track={LEAVE} style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
          {children(shown.old, false)}
        </GlideView>
      )}
      <GlideView key={shown.id} glide={glide} track={ENTER} style={StyleSheet.absoluteFill}>
        {children(shown.id, shown.first)}
      </GlideView>
    </View>
  );
}
