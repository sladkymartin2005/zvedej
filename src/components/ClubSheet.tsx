import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { searchClubs } from '../lib/clubs';
import { useSettings } from '../providers/SettingsProvider';
import { ClubBadge } from './ClubBadge';
import { ListItem, SearchBar, Sheet, T } from './ui';

/** Výběr klubu ze seznamu ČSV; s `onCustom` jde použít i napsaný název (zahraniční nebo zaniklý klub). */
export function ClubSheet({
  visible,
  value,
  onClose,
  onPick,
  onCustom,
}: {
  visible: boolean;
  value: number | null;
  onClose: () => void;
  onPick: (id: number | null) => void;
  onCustom?: (name: string) => void;
}) {
  const { t, colors } = useSettings();
  const [q, setQ] = useState('');
  const sections = useMemo(() => {
    const list = searchClubs(q);
    return (['cechy', 'morava'] as const)
      .map((r) => ({
        title: t(r === 'cechy' ? 'csv.region.cechy' : 'csv.region.morava'),
        data: list.filter((c) => c.region === r),
      }))
      .filter((s) => s.data.length);
  }, [q, t]);
  const custom = q.trim();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pr.chooseClub')} full>
      <View style={{ flex: 1, paddingHorizontal: 16, gap: 8 }}>
        <SearchBar value={q} onChangeText={setQ} placeholder={t('common.search')} />
        <SectionList
          sections={sections}
          keyExtractor={(c) => String(c.id)}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <>
              <ListItem icon="close-circle-outline" title={t('pr.noClub')} onPress={() => onPick(null)} />
              {onCustom && custom ? (
                <ListItem
                  icon="add-circle-outline"
                  title={t('meet.useClub', { name: custom })}
                  onPress={() => onCustom(custom)}
                />
              ) : null}
            </>
          }
          renderSectionHeader={({ section }) => (
            <T v="label" muted style={{ marginTop: 12, marginBottom: 4 }}>
              {section.title}
            </T>
          )}
          renderItem={({ item }) => (
            <View style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
              <ListItem
                left={<ClubBadge club={item} size={32} />}
                title={item.name}
                subtitle={item.city}
                onPress={() => onPick(item.id)}
                right={value === item.id ? <T color={colors.primaryText}>✓</T> : undefined}
              />
            </View>
          )}
        />
      </View>
    </Sheet>
  );
}
