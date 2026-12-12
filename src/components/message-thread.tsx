import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';

import { colors, font, radius, space, SUPPORT_EMAIL } from '@/constants/theme';
import { formatTimestamp } from '@/lib/dates';
import { notify, supabase } from '@/lib/supabase';
import type { Message } from '@/lib/types';

/**
 * One private thread per client. Used by the client (clientId = self) and the coach.
 * Long-press a message to report it (App Store guideline 1.2).
 */
export function MessageThread({ clientId, userId, isCoach }: { clientId: string; userId: string; isCoach: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);
  const headerHeight = useHeaderHeight();

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: true })
      .limit(500);
    setMessages((data as Message[]) ?? []);
    // Mark the other party's messages as read.
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('client_id', clientId)
      .neq('sender_id', userId)
      .is('read_at', null);
  }, [clientId, userId]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const channel = supabase
      .channel(`messages:${clientId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `client_id=eq.${clientId}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientId, load]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    const { data, error } = await supabase
      .from('messages')
      .insert({ client_id: clientId, sender_id: userId, body })
      .select()
      .single();
    setSending(false);
    if (error) {
      Alert.alert('Message not sent', error.message);
      return;
    }
    setDraft('');
    setMessages((prev) => (prev.some((p) => p.id === data.id) ? prev : [...prev, data as Message]));
    notify('message', isCoach ? clientId : undefined);
  };

  const report = (m: Message) => {
    if (m.sender_id === userId) return;
    Alert.alert('Report this message?', `It will be sent for review. You can also email ${SUPPORT_EMAIL}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('reports').insert({ reporter_id: userId, message_id: m.id, reason: 'Reported from chat' });
          Alert.alert('Thanks', 'We received your report and will review it within 24 hours.');
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <Text style={[s.meta, { textAlign: 'center', marginTop: space.xxl }]}>
            {isCoach ? 'No messages yet.' : 'Questions about your training? Message your coach here.'}
          </Text>
        }
        renderItem={({ item }) => {
          const mine = item.sender_id === userId;
          return (
            <Pressable
              onLongPress={() => report(item)}
              accessibilityHint={mine ? undefined : 'Long press to report this message'}
              style={[s.bubble, mine ? s.mine : s.theirs]}>
              <Text style={[s.text, mine && { color: colors.accentText }]}>{item.body}</Text>
              <Text style={[s.meta, mine && { color: '#3b3520' }]}>{formatTimestamp(item.created_at)}</Text>
            </Pressable>
          );
        }}
      />
      <View style={s.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={4000}
          accessibilityLabel="Message"
          style={s.input}
        />
        <Pressable
          onPress={send}
          disabled={sending || !draft.trim()}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={[s.send, (sending || !draft.trim()) && { opacity: 0.5 }]}>
          <Text style={{ color: colors.accentText, fontWeight: '800' }}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bubble: { maxWidth: '82%', borderRadius: radius.lg, padding: space.md, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.accent },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surfaceRaised },
  text: { color: colors.text, fontSize: font.md, lineHeight: 21 },
  meta: { color: colors.textMuted, fontSize: 11 },
  composer: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    color: colors.text,
    fontSize: font.md,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  send: { backgroundColor: colors.accent, borderRadius: radius.md, minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
});
