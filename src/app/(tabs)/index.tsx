import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { TrainingHero } from '../../components/home/TrainingHero';
import { CompetitionsSection, FoldersSection } from '../../components/home/HomeSections';
import { MovedNotice } from '../../components/MovedNotice';
import { ClubBadge, CsvBadge } from '../../components/ClubBadge';
import { Sections, usePager } from '../../components/Sections';
import { Avatar, Columns, ListItem, Loading, Row, Screen, SearchBar, Segmented, T } from '../../components/ui';
import { useDebounced } from '../../hooks/useDebounced';
import { useSession } from '../../hooks/useSession';
import { api } from '../../lib/api';
import { clubName, searchClubs } from '../../lib/clubs';
import { formatCategory } from '../../lib/categories';
import { useIsDesktop } from '../../lib/layout';
import { emitTabEnter, useTabEnter } from '../../lib/tabReset';
import type { Profile } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';

export default function CsvScreen() {
  const { t, colors } = useSettings();
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  // z Přátel se přichází rovnou hledat
  const { search } = useLocalSearchParams<{ search?: string }>();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [asked, setAsked] = useState<string>();
  if (search !== asked) {
    setAsked(search);
    if (search) setSearching(true);
  }
  useEffect(() => {
    if (!search) return;
    router.setParams({ search: undefined });
    input.current?.focus();
  }, [search]);
  const desktop = useIsDesktop();
  const scroller = useRef<ScrollViewInstance>(null);
  const closeSearch = () => {
    setQ('');
    setSearching(false);
    Keyboard.dismiss();
  };
  // po návratu do sekce Svaz: bez hledání a nahoře
  useTabEnter('index', () => {
    closeSearch();
    scroller.current?.scrollTo({ y: 0, animated: false });
  });

  return (
    <Screen wide>
      {!searching && !desktop && (
        // klepnutí na znak vrátí sekci na začátek
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tab.csv')}
          onPress={() => emitTabEnter('index')}
          style={{ alignSelf: 'center', paddingTop: 4, paddingBottom: 12 }}
        >
          <CsvBadge size={56} />
        </Pressable>
      )}
      <Row
        style={
          desktop
            ? { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16, justifyContent: 'space-between' }
            : { paddingHorizontal: 16, paddingTop: searching ? 12 : 0, paddingBottom: searching ? 12 : 16 }
        }
        gap={8}
      >
        {/* počítač: vlevo název sekce, hledání vpravo vedle něj */}
        {desktop && (
          <Row gap={12} style={{ flex: 1 }}>
            <CsvBadge size={40} />
            <T v="h1">{t('tab.csv')}</T>
          </Row>
        )}
        <View style={desktop ? { width: 352 } : { flex: 1 }}>
          <SearchBar
            inputRef={input}
            value={q}
            onChangeText={setQ}
            placeholder={t('csv.searchPlaceholder')}
            onFocus={() => setSearching(true)}
            onClose={searching ? closeSearch : undefined}
          />
        </View>
      </Row>

      {searching ? (
        <SearchResults q={q} />
      ) : (
        <ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        >
          <MovedNotice />
          <Columns
            gap={0}
            main={
              <>
                <TrainingHero />
                <CompetitionsSection />
              </>
            }
            side={<FoldersSection />}
          />
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 28 }} color={colors.textMuted}>
            {t('csv.source')}
          </T>
        </ScrollView>
      )}
    </Screen>
  );
}

const FILTERS = ['lifters', 'clubs'] as const;
type Filter = (typeof FILTERS)[number];

function SearchResults({ q }: { q: string }) {
  const { t, colors } = useSettings();
  const me = useSession();
  const dq = useDebounced(q, 300);
  const [result, setResult] = useState<{ q: string; list: Profile[]; failed?: boolean } | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<Filter>('lifters');
  const pager = usePager(0);

  useEffect(() => {
    api
      .clubMemberCounts()
      .then(setCounts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .searchProfiles(dq)
      .then((list) => alive && setResult({ q: dq, list }))
      .catch(() => alive && setResult({ q: dq, list: [], failed: true }));
    return () => {
      alive = false;
    };
  }, [dq]);

  const clubs = searchClubs(dq);
  // sám sebe ve výsledcích nikdo nehledá
  const people = result && result.q === dq ? result.list.filter((p) => p.id !== me) : null;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Segmented
          pager={pager}
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'lifters', label: `${t('csv.lifters')}${people ? ` (${people.length})` : ''}`, icon: 'person-outline' },
            { key: 'clubs', label: `${t('csv.clubs')} (${clubs.length})`, icon: 'people-outline' },
          ]}
        />
      </View>
      <Sections pager={pager} keys={FILTERS} value={filter} onChange={setFilter}>
        {(k) =>
          k === 'lifters' ? (
            people === null ? (
              <Loading like="search" />
            ) : (
              <FlatList
                data={people}
                keyboardShouldPersistTaps="handled"
                keyExtractor={(p) => p.id}
                contentContainerStyle={{ paddingBottom: 24 }}
                ListEmptyComponent={
                  <T muted style={{ textAlign: 'center', padding: 24 }}>
                    {t(result?.failed ? 'common.error' : 'csv.noResults')}
                  </T>
                }
                renderItem={({ item }) => (
                  <ListItem
                    title={`${item.firstName} ${item.lastName}`}
                    subtitle={[clubName(item.clubId), item.weightCategory ? formatCategory(item.weightCategory) : null]
                      .filter(Boolean)
                      .join(', ')}
                    onPress={() => router.push(`/user/${item.id}`)}
                    left={
                      <Avatar
                        uri={item.avatarUrl}
                        color={item.avatarColor}
                        name={`${item.firstName} ${item.lastName}`}
                        size={40}
                      />
                    }
                  />
                )}
              />
            )
          ) : (
            <FlatList
              data={clubs}
              keyboardShouldPersistTaps="handled"
              keyExtractor={(c) => String(c.id)}
              contentContainerStyle={{ paddingBottom: 24 }}
              renderItem={({ item }) => (
                <ListItem
                  left={<ClubBadge club={item} size={34} />}
                  title={item.name}
                  subtitle={`${item.city}, ${t(item.region === 'cechy' ? 'csv.region.cechy' : 'csv.region.morava')}`}
                  value={counts[item.id] ? `${counts[item.id]}` : undefined}
                  right={counts[item.id] ? <Ionicons name="person" size={14} color={colors.textMuted} /> : undefined}
                  onPress={() => router.push(`/club/${item.id}`)}
                />
              )}
            />
          )
        }
      </Sections>
    </View>
  );
}
