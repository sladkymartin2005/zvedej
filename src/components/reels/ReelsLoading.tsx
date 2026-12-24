import React from 'react';
import { StyleSheet, View } from 'react-native';
import { radius } from '../../lib/theme';
import { Skeleton, SkeletonGroup } from '../ui';

/** Kostry na tmavém pozadí Výzvy: stejné rozměry a místa jako hotová videa, žebříček a vítězové. */

/** jméno autora a popisek vlevo dole, srdíčko vpravo */
export function ReelLoading({ bottomInset = 0 }: { bottomInset?: number }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.meta, { bottom: bottomInset + 20 }]}>
        <SkeletonGroup>
          <View style={{ gap: 8 }}>
            <View style={styles.row}>
              <Skeleton width={38} height={38} r={19} style={styles.night} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="55%" height={16} style={styles.night} />
                <Skeleton width="40%" height={11} style={styles.night} />
              </View>
            </View>
            <Skeleton width="80%" style={styles.night} />
          </View>
        </SkeletonGroup>
      </View>
      <View style={[styles.side, { bottom: bottomInset + 24 }]}>
        <SkeletonGroup>
          <Skeleton width={36} height={36} r={18} style={styles.night} />
        </SkeletonGroup>
      </View>
    </View>
  );
}

/** řádky žebříčku videí */
export function RankingLoading() {
  return (
    <SkeletonGroup>
      <View style={{ gap: 8 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} height={RANK_ROW_H} r={radius.md} style={styles.night} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** dlaždice vítězů po dvou */
export function WinnersLoading({ width }: { width: number }) {
  return (
    <SkeletonGroup>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width={width} height={width / WINNER_RATIO} r={radius.lg} style={styles.night} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** řádek žebříčku: fotka 42, odsazení 12 a rámeček */
export const RANK_ROW_H = 68;
/** poměr stran dlaždice vítěze */
export const WINNER_RATIO = 0.72;

const styles = StyleSheet.create({
  night: { backgroundColor: 'rgba(255,255,255,0.14)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { position: 'absolute', left: 14, right: 80 },
  side: { position: 'absolute', right: 6, width: 48, alignItems: 'center' },
});
