import React from 'react';
import { FONTS } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { T } from '../ui';
import type { SchemeParts } from './format';

/** Zápis nástupů na jednom řádku s tučnou zátěží: „3 × 2  70 kg (70 %)“ */
export function SchemeText({ parts, v = 'small' }: { parts: SchemeParts; v?: 'small' | 'body' }) {
  const { colors } = useSettings();
  return (
    <T v={v} muted tabular>
      {parts.base}
      {parts.load ? (
        <>
          {'\u2003'}
          <T v={v} tabular color={colors.support} style={{ fontFamily: FONTS.bold }}>
            {parts.load}
          </T>
        </>
      ) : null}
      {parts.extra ? ` ${parts.extra}` : ''}
    </T>
  );
}
