import React, { useLayoutEffect, useRef } from 'react';
import { Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { isReducedMotion } from '../lib/motion';
import { Chip } from './ui';

export type ChipItem<K extends string> = { key: K; label: string; icon?: React.ComponentProps<typeof Chip>['icon'] };

/**
 * Řádek voleb do strany. Dojede až ke kraji karty nebo obrazovky (`bleed` = okraj rodiče)
 * a vybranou volbu si sám přisune do výhledu: napoprvé rovnou, při změně plynule.
 */
export function ChipScroller<K extends string>({
  items,
  value,
  onChange,
  bleed = 16,
}: {
  items: readonly ChipItem<K>[];
  value: K | null | undefined;
  onChange: (key: K) => void;
  bleed?: number;
}) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const chosenRef = useRef<React.ComponentRef<typeof View>>(null);
  const placesRef = useRef(new Map<string, { x: number; width: number }>());
  const viewportRef = useRef(0);
  const shownRef = useRef<string | null | undefined>(undefined);

  const reveal = () => {
    if (!value) return;
    const animated = shownRef.current !== undefined && shownRef.current !== value && !isReducedMotion();
    let place = placesRef.current.get(value);
    let viewport = viewportRef.current;
    if (Platform.OS === 'web') {
      const chip = chosenRef.current as unknown as HTMLElement | null;
      const box = scrollRef.current as unknown as HTMLElement | null;
      if (!chip || !box) return;
      place = { x: chip.offsetLeft, width: chip.offsetWidth };
      viewport = box.clientWidth;
    }
    if (!place || !viewport) return;
    shownRef.current = value;
    scrollRef.current?.scrollTo({ x: Math.max(0, place.x + place.width / 2 - viewport / 2), animated });
  };
  useLayoutEffect(reveal, [value]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, flexShrink: 0, marginHorizontal: -bleed }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: bleed }}
      onLayout={(e) => {
        viewportRef.current = e.nativeEvent.layout.width;
        if (shownRef.current === undefined) reveal();
      }}
    >
      {items.map((it) => (
        <View
          key={it.key}
          ref={it.key === value ? chosenRef : undefined}
          onLayout={(e) => {
            placesRef.current.set(it.key, e.nativeEvent.layout);
            if (it.key === value && shownRef.current === undefined) reveal();
          }}
        >
          <Chip label={it.label} icon={it.icon} on={it.key === value} onPress={() => onChange(it.key)} />
        </View>
      ))}
    </ScrollView>
  );
}
