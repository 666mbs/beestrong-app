import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button, Loading, Screen } from '@/components/ui';
import { useWorkout, WorkoutBody } from '@/components/workout-detail';
import { supabase } from '@/lib/supabase';

export default function PreviewWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workout, items, loading } = useWorkout(id);
  if (loading || !workout) return <Loading />;

  const remove = () =>
    Alert.alert('Delete this workout?', 'Any check-ins logged against it will also be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('workouts').delete().eq('id', workout.id);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <WorkoutBody workout={workout} items={items} />
      <Button
        title="Copy as new workout"
        variant="secondary"
        onPress={() => router.push({ pathname: '/build/[clientId]', params: { clientId: workout.client_id, copyFrom: workout.id } })}
      />
      <Button title="Delete workout" variant="danger" onPress={remove} />
    </Screen>
  );
}
