import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Body, Card, Empty, Heading, Pill, styles, Title } from '@/components/ui';
import { space } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { formatShortDate, toISODate, weekStart } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Checkin, Workout } from '@/lib/types';

type Row = Workout & { done: boolean };

export default function Today() {
  const { session, profile } = useAuth();
  const [workouts, setWorkouts] = useState<Row[]>([]);
  const [checkedInThisWeek, setCheckedInThisWeek] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    const uid = session.user.id;
    const since = new Date();
    since.setDate(since.getDate() - 14);
    const [{ data: w }, { data: logs }, { data: c }] = await Promise.all([
      supabase
        .from('workouts')
        .select('*')
        .eq('client_id', uid)
        .gte('scheduled_for', toISODate(since))
        .order('scheduled_for', { ascending: true }),
      supabase.from('workout_logs').select('workout_id').eq('client_id', uid),
      supabase.from('checkins').select('id').eq('client_id', uid).eq('week_start', weekStart()).maybeSingle(),
    ]);
    const done = new Set((logs ?? []).map((l: { workout_id: string }) => l.workout_id));
    setWorkouts(((w as Workout[]) ?? []).map((x) => ({ ...x, done: done.has(x.id) })));
    setCheckedInThisWeek(Boolean(c as Checkin | null));
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const today = toISODate(new Date());
  const upcoming = workouts.filter((w) => !w.done && w.scheduled_for >= today);
  const missed = workouts.filter((w) => !w.done && w.scheduled_for < today);
  const completed = workouts.filter((w) => w.done).reverse();
  const firstName = profile?.full_name?.split(' ')[0];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 }}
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
      <Title>{firstName ? `Hi, ${firstName}` : 'Your training'}</Title>

      {!checkedInThisWeek ? (
        <Card onPress={() => router.push('/checkin')} accessibilityLabel="Do your weekly check-in" style={{ borderColor: '#f4cb45' }}>
          <Heading>Weekly check-in is due</Heading>
          <Body muted>Two minutes. Tell your coach how the week went.</Body>
        </Card>
      ) : null}

      <Heading>Up next</Heading>
      {upcoming.length === 0 && missed.length === 0 ? (
        <Empty title="Nothing scheduled yet" body="Your coach will add your next workouts here. Pull down to refresh." />
      ) : null}
      {[...missed, ...upcoming].map((w) => (
        <WorkoutCard key={w.id} workout={w} today={today} />
      ))}

      {completed.length > 0 ? <Heading>Completed</Heading> : null}
      {completed.map((w) => (
        <WorkoutCard key={w.id} workout={w} today={today} />
      ))}
    </ScrollView>
  );
}

function WorkoutCard({ workout, today }: { workout: Row; today: string }) {
  const label = workout.scheduled_for === today ? 'Today' : formatShortDate(workout.scheduled_for);
  return (
    <Card
      onPress={() => router.push({ pathname: '/workout/[id]', params: { id: workout.id } })}
      accessibilityLabel={`${workout.title}, ${label}${workout.done ? ', completed' : ''}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <Heading>{workout.title}</Heading>
        {workout.done ? (
          <Pill text="Done" tone="success" />
        ) : workout.scheduled_for < today ? (
          <Pill text="Missed" tone="danger" />
        ) : (
          <Pill text={label} tone={workout.scheduled_for === today ? 'accent' : 'default'} />
        )}
      </View>
      {workout.coach_notes ? <Body muted>{workout.coach_notes}</Body> : null}
    </Card>
  );
}
