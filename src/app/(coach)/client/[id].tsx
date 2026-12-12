import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Card, Empty, Heading, Loading, Pill, Screen, Title } from '@/components/ui';
import { space } from '@/constants/theme';
import { formatShortDate, toISODate } from '@/lib/dates';
import { SCREENING_QUESTIONS } from '@/lib/screening';
import { supabase } from '@/lib/supabase';
import type { Checkin, Profile, Workout, WorkoutLog } from '@/lib/types';

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [client, setClient] = useState<Profile | null>(null);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [logs, setLogs] = useState<(WorkoutLog & { workout: { title: string } | null })[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  const load = useCallback(async () => {
    if (!id) return;
    const [{ data: p }, { data: c }, { data: l }, { data: w }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('checkins').select('*').eq('client_id', id).order('week_start', { ascending: false }).limit(10),
      supabase.from('workout_logs').select('*, workout:workouts(title)').eq('client_id', id).order('completed_at', { ascending: false }).limit(20),
      supabase.from('workouts').select('*').eq('client_id', id).order('scheduled_for', { ascending: false }).limit(20),
    ]);
    setClient(p as Profile);
    setCheckins((c as Checkin[]) ?? []);
    setLogs((l as typeof logs) ?? []);
    setWorkouts((w as Workout[]) ?? []);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!client) return <Loading />;

  const loggedIds = new Set(logs.map((l) => l.workout_id));
  const today = toISODate(new Date());
  const flaggedAnswers = SCREENING_QUESTIONS.filter((q) => client.screening?.[q.id] === true);

  return (
    <Screen>
      <Title>{client.full_name ?? 'Client'}</Title>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button title="New workout" onPress={() => router.push({ pathname: '/build/[clientId]', params: { clientId: client.id } })} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Message" variant="secondary" onPress={() => router.push({ pathname: '/thread/[clientId]', params: { clientId: client.id } })} />
        </View>
      </View>

      <Card>
        <Heading>Profile</Heading>
        <Body><Body style={{ fontWeight: '700' }}>Goals: </Body>{client.goals ?? '—'}</Body>
        <Body><Body style={{ fontWeight: '700' }}>Equipment: </Body>{client.equipment ?? '—'}</Body>
        <Body><Body style={{ fontWeight: '700' }}>Days/week: </Body>{client.training_days_per_week ?? '—'}</Body>
        {client.screening_flagged ? (
          <View style={{ gap: space.xs }}>
            <Pill text="Health screen: answered yes" tone="danger" />
            {flaggedAnswers.map((q) => (
              <Body key={q.id} muted>• {q.text}</Body>
            ))}
            <Body muted>Client acknowledged they should get medical clearance before training.</Body>
          </View>
        ) : (
          <Pill text="Health screen: all no" tone="success" />
        )}
      </Card>

      <Heading>Weekly check-ins</Heading>
      {checkins.length === 0 ? <Empty title="No check-ins yet" /> : null}
      {checkins.map((c) => (
        <Card key={c.id} onPress={() => router.push({ pathname: '/review-checkin/[id]', params: { id: c.id } })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '700' }}>Week of {formatShortDate(c.week_start)}</Body>
            {c.coach_reply ? <Pill text="Replied" tone="success" /> : <Pill text="Needs reply" tone="accent" />}
          </View>
          <Body muted>Energy {c.energy}/5 · Sleep {c.sleep}/5 · Stress {c.stress}/5 · Soreness {c.soreness}/5</Body>
          {c.had_pain ? <Pill text="Reported pain" tone="danger" /> : null}
        </Card>
      ))}

      <Heading>Workout check-ins</Heading>
      {logs.length === 0 ? <Empty title="No finished workouts yet" /> : null}
      {logs.map((l) => (
        <Card key={l.id} onPress={() => router.push({ pathname: '/review-log/[id]', params: { id: l.id } })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Body style={{ fontWeight: '700', flex: 1 }}>{l.workout?.title ?? 'Workout'}</Body>
            {l.coach_reply ? <Pill text="Replied" tone="success" /> : <Pill text="Needs reply" tone="accent" />}
          </View>
          <Body muted>
            {formatShortDate(toISODate(new Date(l.completed_at)))} · Effort {l.effort ?? '–'}/10
          </Body>
          {l.had_pain ? <Pill text="Reported pain" tone="danger" /> : null}
        </Card>
      ))}

      <Heading>Assigned workouts</Heading>
      {workouts.length === 0 ? <Empty title="No workouts assigned" body="Tap New workout to build their first one." /> : null}
      {workouts.map((w) => (
        <Card key={w.id} onPress={() => router.push({ pathname: '/preview/[id]', params: { id: w.id } })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Body style={{ fontWeight: '700', flex: 1 }}>{w.title}</Body>
            {loggedIds.has(w.id) ? (
              <Pill text="Done" tone="success" />
            ) : w.scheduled_for < today ? (
              <Pill text="Missed" tone="danger" />
            ) : (
              <Pill text={formatShortDate(w.scheduled_for)} />
            )}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
