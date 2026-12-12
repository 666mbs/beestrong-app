import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Body, Card, Empty, Heading, Pill, styles, Title } from '@/components/ui';
import { space } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

type ClientRow = Profile & {
  needsReply: number;
  painFlag: boolean;
  unread: number;
};

export default function Clients() {
  const { session } = useAuth();
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const [{ data: clients }, { data: checkins }, { data: logs }, { data: unread }] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'client').order('full_name'),
      supabase.from('checkins').select('client_id, had_pain').is('coach_reply', null),
      supabase.from('workout_logs').select('client_id, had_pain').is('coach_reply', null),
      supabase.from('messages').select('client_id').neq('sender_id', session.user.id).is('read_at', null),
    ]);
    const pending = [...(checkins ?? []), ...(logs ?? [])] as { client_id: string; had_pain: boolean }[];
    setRows(
      ((clients as Profile[]) ?? []).map((c) => ({
        ...c,
        needsReply: pending.filter((p) => p.client_id === c.id).length,
        painFlag: pending.some((p) => p.client_id === c.id && p.had_pain),
        unread: (unread ?? []).filter((m: { client_id: string }) => m.client_id === c.id).length,
      })),
    );
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const sorted = [...rows].sort(
    (a, b) => Number(b.painFlag) - Number(a.painFlag) || b.needsReply + b.unread - (a.needsReply + a.unread),
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      <Title>Clients</Title>
      {sorted.length === 0 ? (
        <Empty title="No clients yet" body="When someone signs up and finishes onboarding, they'll show up here." />
      ) : null}
      {sorted.map((c) => (
        <Card
          key={c.id}
          onPress={() => router.push({ pathname: '/client/[id]', params: { id: c.id } })}
          accessibilityLabel={`${c.full_name ?? 'Client'}${c.painFlag ? ', reported pain' : ''}`}>
          <Heading>{c.full_name ?? 'Unnamed client'}</Heading>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {c.painFlag ? <Pill text="Reported pain" tone="danger" /> : null}
            {c.screening_flagged ? <Pill text="Health screen flag" tone="danger" /> : null}
            {c.needsReply ? <Pill text={`${c.needsReply} to review`} tone="accent" /> : null}
            {c.unread ? <Pill text={`${c.unread} new message${c.unread > 1 ? 's' : ''}`} tone="accent" /> : null}
            {!c.onboarded_at ? <Pill text="Onboarding" /> : null}
          </View>
          {c.goals ? <Body muted numberOfLines={2}>{c.goals}</Body> : null}
        </Card>
      ))}
    </ScrollView>
  );
}
