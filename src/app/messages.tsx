import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { ConversationList } from '../components/chat/ConversationList';
import { ChatPanes } from '../components/chat/ChatPanes';
import { Empty } from '../components/ui';
import { useSettings } from '../providers/SettingsProvider';

export default function MessagesScreen() {
  const { t } = useSettings();
  return (
    <ChatPanes
      list={<ConversationList onOpen={(id) => router.push(`/chat/${id}`)} />}
      chat={
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Empty icon="chatbubbles-outline" text={t('soc.pickChat')} />
        </View>
      }
      narrow="list"
    />
  );
}
