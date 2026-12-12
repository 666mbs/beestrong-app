import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { ExerciseVideo } from '@/components/exercise-video';
import { Body, Card, Heading, Pill, Title } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { formatShortDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Workout, WorkoutItemWithExercise } from '@/lib/types';
import { describePrescription, groupWorkoutItems } from '@/lib/workout';

async function fetchWorkout(id: string | undefined) {
  if (!id) return null;
  const [{ data: w }, { data: it }] = await Promise.all([
    supabase.from('workouts').select('*').eq('id', id).single(),
    supabase.from('workout_items').select('*, exercise:exercises(*)').eq('workout_id', id).order('position'),
  ]);
  return { workout: w as Workout, items: (it as WorkoutItemWithExercise[]) ?? [] };
}

export function useWorkout(id: string | undefined) {
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [items, setItems] = useState<WorkoutItemWithExercise[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const result = await fetchWorkout(id);
    if (!result) return;
    setWorkout(result.workout);
    setItems(result.items);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    let active = true;
    fetchWorkout(id).then((result) => {
      if (!active || !result) return;
      setWorkout(result.workout);
      setItems(result.items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  return { workout, items, loading, reload: load };
}

/** Read-only workout view: shared by the client and the coach's preview. */
export function WorkoutBody({ workout, items }: { workout: Workout; items: WorkoutItemWithExercise[] }) {
  const groups = groupWorkoutItems(items);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Title>{workout.title}</Title>
        <Body muted>{formatShortDate(workout.scheduled_for)}</Body>
      </View>
      {workout.coach_notes ? (
        <Card style={{ borderColor: colors.accent }}>
          <Heading>From your coach</Heading>
          <Body>{workout.coach_notes}</Body>
        </Card>
      ) : null}
      {groups.map((g) => (
        <View key={g.key} style={{ gap: space.md }}>
          <Heading>{g.title}</Heading>
          {g.items.map((item) => (
            <Card key={item.id}>
              <Heading>{item.exercise.name}</Heading>
              {describePrescription(item) ? <Pill text={describePrescription(item)} tone="accent" /> : null}
              <ExerciseVideo path={item.exercise.video_path} label={item.exercise.name} />
              {item.notes ? <Body>{item.notes}</Body> : null}
              {item.exercise.cues ? (
                <Body muted>
                  <Body style={{ fontWeight: '700' }}>How: </Body>
                  {item.exercise.cues}
                </Body>
              ) : null}
              {item.exercise.purpose ? (
                <Body muted>
                  <Body style={{ fontWeight: '700' }}>Why: </Body>
                  {item.exercise.purpose}
                </Body>
              ) : null}
            </Card>
          ))}
        </View>
      ))}
    </View>
  );
}
