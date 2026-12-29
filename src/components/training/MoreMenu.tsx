import React, { useState } from 'react';
import { View } from 'react-native';
import { useSettings } from '../../providers/SettingsProvider';
import { IconButton, ListGroup, ListItem, Sheet, type IconName } from '../ui';

export interface MoreItem {
  icon: IconName;
  title: string;
  subtitle?: string;
  danger?: boolean;
  onPress: () => void;
}

/** Tři tečky: méně časté volby na jednom místě */
export function MoreMenu({ title, items }: { title: string; items: (MoreItem | false | null | undefined)[] }) {
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton name="ellipsis-horizontal" label={t('tr.more')} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        <View style={{ paddingHorizontal: 16 }}>
          <ListGroup>
            {items.map(
              (i) =>
                i && (
                  <ListItem
                    key={i.title}
                    icon={i.icon}
                    title={i.title}
                    subtitle={i.subtitle}
                    danger={i.danger}
                    onPress={() => {
                      setOpen(false);
                      i.onPress();
                    }}
                  />
                ),
            )}
          </ListGroup>
        </View>
      </Sheet>
    </>
  );
}
