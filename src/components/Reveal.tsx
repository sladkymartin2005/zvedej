import React, { use, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Glide } from '../lib/glide';
import { GlideView, type Track } from './GlideView';
import { PageActive } from './Sections';

/** Graf počká, až ho člověk opravdu uvidí: sousední sekce se připravují dopředu schované. */
export function useFirstSeen() {
  const active = use(PageActive);
  const [seen, setSeen] = useState(active);
  if (active && !seen) setSeen(true);
  return seen;
}

/** Graf se napoprvé jednou odkryje zleva doprava: okno přijíždí a obsah v něm jede proti němu, takže stojí na místě. */
export function Reveal({
  width,
  animate = true,
  children,
}: {
  width: number;
  /** false = ukázat rovnou (graf jen přešel na jiné hodnoty) */
  animate?: boolean;
  children: React.ReactNode;
}) {
  const [glide] = useState(() => new Glide(animate ? 0 : 1, 0.002));
  const seen = useFirstSeen();
  useEffect(() => {
    if (seen) glide.to(1, { response: 0.4 });
  }, [glide, seen]);
  const frame: Track = { input: [0, 1], translateX: [-width, 0] };
  const still: Track = { input: [0, 1], translateX: [width, 0] };
  return (
    <View style={styles.box} pointerEvents="box-none">
      <GlideView glide={glide} track={frame} style={styles.box} pointerEvents="box-none">
        <GlideView glide={glide} track={still} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {children}
        </GlideView>
      </GlideView>
    </View>
  );
}

const styles = StyleSheet.create({ box: { ...StyleSheet.absoluteFill, overflow: 'hidden' } });
