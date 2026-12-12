import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Body, Button, Card, Heading, Loading, Screen } from '@/components/ui';
import { useWorkout, WorkoutBody } from '@/components/workout-detail';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { WorkoutLog } from '@/lib/types';

export default function ClientWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { workout, items, loading } = useWorkout(id);
  const [log, setLog] = useState<WorkoutLog | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!id || !session) return;
      supabase
        .from('workout_logs')
        .select('*')
        .eq('workout_id', id)
        .eq('client_id', session.user.id)
        .maybeSingle()
        .then(({ data }) => setLog(data as WorkoutLog | null));
    }, [id, session]),
  );

  if (loading || !workout) return <Loading />;

  return (
    <Screen>
      <WorkoutBody workout={workout} items={items} />
      {log ? (
        <Card>
          <Heading>You finished this workout</Heading>
          {log.effort ? <Body muted>Effort: {log.effort}/10</Body> : null}
          {log.notes ? <Body>{log.notes}</Body> : null}
          {log.coach_reply ? (
            <>
              <Heading>Coach reply</Heading>
              <Body>{log.coach_reply}</Body>
            </>
          ) : (
            <Body muted>Your coach will review it soon.</Body>
          )}
        </Card>
      ) : (
        <Button
          title="Finish & check in"
          onPress={() => router.push({ pathname: '/log/[id]', params: { id: workout.id } })}
          accessibilityHint="Log what you did and tell your coach how it felt"
        />
      )}
    </Screen>
  );
}
