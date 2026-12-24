import { Image } from 'expo-image';
import React from 'react';
import { Text, View } from 'react-native';
import { CLUB_LOGOS, CLUB_LOGOS_DARK_INK } from '../data/clubLogos';
import { clubInitials } from '../lib/clubs';
import { FONTS } from '../lib/theme';
import type { Club } from '../lib/types';
import { useSettings } from '../providers/SettingsProvider';

/** Zkratka v kroužku místo loga. Celý název je vždy napsaný vedle, čtečka proto kroužek přeskočí. */
function InitialsBadge({ text, size, color, ink, outline }: { text: string; size: number; color: string; ink: string; outline?: boolean }) {
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: outline ? 'transparent' : color,
        borderWidth: outline ? 1.5 : 0,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        allowFontScaling={false}
        style={{
          color: outline ? color : ink,
          fontFamily: FONTS.black,
          fontSize: size * (text.length > 2 ? 0.34 : 0.4),
          letterSpacing: text.length > 2 ? -0.2 : 0,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

/** Znak klubu: logo, pokud k němu klub dal souhlas (src/data/clubLogos.ts), jinak iniciály. */
export function ClubBadge({ club, size = 28 }: { club: Pick<Club, 'id' | 'name'> | null | undefined; size?: number }) {
  const { colors, isDark } = useSettings();
  if (!club) return null;
  const logo = CLUB_LOGOS[club.id];
  if (!logo) return <InitialsBadge text={clubInitials(club.name)} size={size} color={colors.primary} ink="#FFFFFF" />;
  // logo s tmavou kresbou by v tmavém režimu zaniklo – podložíme ho světlým kruhem
  const plate = isDark && CLUB_LOGOS_DARK_INK.has(club.id);
  const pad = plate ? Math.round(size * 0.12) : 0;
  return (
    <View style={{ padding: pad, borderRadius: size / 2, backgroundColor: plate ? '#F4F6F9' : 'transparent' }}>
      <Image
        source={logo}
        style={{ width: size - pad * 2, height: size - pad * 2 }}
        contentFit="contain"
        accessibilityLabel={club.name}
      />
    </View>
  );
}

/** Zkratka Českého svazu vzpírání. Znak svazu (lev) aplikace bez souhlasu nepoužívá. */
export function CsvBadge({ size = 40, color, ink = '#FFFFFF', outline }: { size?: number; color?: string; ink?: string; outline?: boolean }) {
  const { colors } = useSettings();
  return <InitialsBadge text="ČSV" size={size} color={color ?? colors.supportFill} ink={ink} outline={outline} />;
}
