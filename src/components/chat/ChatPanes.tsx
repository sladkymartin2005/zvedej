import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useColumns } from '../../lib/layout';
import { useSettings } from '../../providers/SettingsProvider';
import { Screen } from '../ui';

/** Zprávy na počítači: vlevo seznam konverzací, vpravo chat. V úzkém okně a na telefonu jen `narrow`. */
export function ChatPanes({ list, chat, narrow }: { list: React.ReactNode; chat: React.ReactNode; narrow: 'list' | 'chat' }) {
  const { colors } = useSettings();
  const columns = useColumns();
  if (!columns) return narrow === 'list' ? <Screen>{list}</Screen> : <>{chat}</>;
  return (
    <Screen wide>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ width: 352 }}>{list}</View>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            borderLeftWidth: StyleSheet.hairlineWidth,
            borderRightWidth: StyleSheet.hairlineWidth,
            borderColor: colors.border,
          }}
        >
          {chat}
        </View>
      </View>
    </Screen>
  );
}
