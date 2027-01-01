import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatMonth, monthName } from '../../lib/date';
import { PORTRAIT } from '../../lib/profileFit';
import { BLUE, FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { withAlpha } from '../../lib/gradient';
import type { ChallengeVideo } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';

const FADE = [withAlpha(FLAG.blue, 0), withAlpha(FLAG.blue, 0.7), FLAG.blue] as const;
/** užší náhled má jen zkratku měsíce, celý název by se nevešel */
const SHORT = 66;

/** Náhled videa na profilu: celý záběr, jak je natočený, dole měsíc. */
export function VideoTile({
  video,
  width,
  height,
  maxWidth,
  onPress,
}: {
  video: ChallengeVideo;
  width: number;
  height: number;
  maxWidth: number;
  onPress: () => void;
}) {
  const { locale } = useSettings();
  const [aspect, setAspect] = useState(PORTRAIT);
  // video na šířku je stejně vysoké jako ostatní, jen širší
  const w = Math.abs(aspect - PORTRAIT) < 0.03 ? width : Math.min(maxWidth, Math.round(height * aspect));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={formatMonth(video.month, locale)}
      style={[styles.tile, { width: w, height }]}
      onPress={onPress}
    >
      {video.thumbnailUrl ? (
        <Image
          source={{ uri: video.thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          onLoad={({ source }) => source.width > 0 && source.height > 0 && setAspect(source.width / source.height)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name="play" size={24} color={withAlpha(FLAG.white, 0.6)} />
        </View>
      )}
      <LinearGradient colors={FADE} locations={[0, 0.55, 0.9]} style={styles.fade} />
      <View style={[styles.meta, w < SHORT && { left: 6, right: 4, bottom: 5 }]}>
        <T style={[styles.month, { fontSize: w < SHORT ? 12 : w < 84 ? 13 : 15 }]} color={FLAG.white} numberOfLines={1}>
          {monthName(video.month, locale, w < SHORT)}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', backgroundColor: BLUE[900], ...rounded(radius.md) },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%' },
  meta: { position: 'absolute', left: 8, right: 4, bottom: 7 },
  month: { fontFamily: FONTS.black, lineHeight: 18, letterSpacing: -0.4, transform: [{ skewX: '-9deg' }] },
});
