import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Body, Button, Card, ErrorText, Field, Heading, Loading, Pill, Screen, Title } from '@/components/ui';
import { formatTimestamp } from '@/lib/dates';
import { notify, supabase } from '@/lib/supabase';
import type { ItemLog, WorkoutItemWithExercise, WorkoutLog } from '@/lib/types';
import { describePrescription, groupWorkoutItems } from '@/lib/workout';

type LogRow = WorkoutLog & {
  workout: { title: string } | null;
  client: { full_name: string | null } | null;
};

export default function ReviewLog() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [log, setLog] = useState<LogRow | null>(null);
  const [items, setItems] = useState<WorkoutItemWithExercise[]>([]);
  const [itemLogs, setItemLogs] = useState<ItemLog[]>([]);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('workout_logs')
        .select('*, workout:workouts(title), client:profiles(full_name)')
        .eq('id', id)
        .single();
      if (!data) return;
      setLog(data as LogRow);
      setReply(data.coach_reply ?? '');
      const [{ data: it }, { data: il }] = await Promise.all([
        supabase.from('workout_items').select('*, exercise:exercises(*)').eq('workout_id', data.workout_id).order('position'),
        supabase.from('item_logs').select('*').eq('log_id', id),
      ]);
      setItems((it as WorkoutItemWithExercise[]) ?? []);
      setItemLogs((il as ItemLog[]) ?? []);
    })();
  }, [id]);

  if (!log) return <Loading />;

  const send = async () => {
    if (!reply.trim()) return setError('Write a reply first.');
    setSaving(true);
    const { error: dbError } = await supabase
      .from('workout_logs')
      .update({ coach_reply: reply.trim(), replied_at: new Date().toISOString() })
      .eq('id', log.id);
    setSaving(false);
    if (dbError) return setError(dbError.message);
    notify('reply', log.client_id);
    router.back();
  };

  return (
    <Screen>
      <Title>{log.workout?.title ?? 'Workout'}</Title>
      <Body muted>
        {log.client?.full_name ?? 'Client'} · {formatTimestamp(log.completed_at)}
      </Body>
      <Card>
        <Body>Effort: {log.effort ?? '–'}/10</Body>
        {log.had_pain ? (
          <>
            <Pill text="Reported pain" tone="danger" />
            <Body>{log.pain_notes}</Body>
          </>
        ) : (
          <Body muted>No pain reported.</Body>
        )}
        {log.notes ? <Body>{log.notes}</Body> : null}
      </Card>
      {groupWorkoutItems(items).map((g) => (
        <Card key={g.key}>
          <Heading>{g.title}</Heading>
          {g.items.map((item) => {
            const done = itemLogs.find((l) => l.item_id === item.id);
            const actual = done ? [done.sets_done && `${done.sets_done} sets`, done.reps_done, done.load_used].filter(Boolean).join(' · ') : null;
            return (
              <Body key={item.id}>
                <Body style={{ fontWeight: '700' }}>{item.exercise.name}</Body>
                {'\n'}Plan: {describePrescription(item) || '—'}
                {'\n'}Did: {actual || 'not logged'}
              </Body>
            );
          })}
        </Card>
      ))}
      <Field label="Your reply" value={reply} onChangeText={setReply} multiline />
      <ErrorText message={error} />
      <Button title={log.coach_reply ? 'Update reply' : 'Send reply'} onPress={send} loading={saving} />
    </Screen>
  );
}
