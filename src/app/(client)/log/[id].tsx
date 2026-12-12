import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Card, ErrorText, Field, Heading, Loading, Rating, Screen, YesNo } from '@/components/ui';
import { useWorkout } from '@/components/workout-detail';
import { space } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { notify, supabase } from '@/lib/supabase';
import { describePrescription, groupWorkoutItems } from '@/lib/workout';

type ItemEntry = { sets: string; reps: string; load: string };

/** After-workout check-in: what was done, how hard it felt, any pain. */
export default function LogWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { workout, items, loading } = useWorkout(id);
  const [entries, setEntries] = useState<Record<string, ItemEntry>>({});
  const [effort, setEffort] = useState<number | null>(null);
  const [hadPain, setHadPain] = useState<boolean | undefined>(undefined);
  const [painNotes, setPainNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading || !workout) return <Loading />;

  const set = (itemId: string, key: keyof ItemEntry, value: string) =>
    setEntries((e) => ({ ...e, [itemId]: { ...(e[itemId] ?? { sets: '', reps: '', load: '' }), [key]: value } }));

  const save = async () => {
    if (!session) return;
    setError(null);
    if (effort == null) return setError('How hard was it? Pick a number from 1 to 10.');
    if (hadPain === undefined) return setError('Let your coach know if anything hurt.');
    if (hadPain && !painNotes.trim()) return setError('Tell your coach where it hurt and when.');
    setSaving(true);
    const { data: log, error: logError } = await supabase
      .from('workout_logs')
      .insert({
        workout_id: workout.id,
        client_id: session.user.id,
        effort,
        had_pain: hadPain,
        pain_notes: hadPain ? painNotes.trim() : null,
        notes: notes.trim() || null,
      })
      .select()
      .single();
    if (logError || !log) {
      setSaving(false);
      return setError(logError?.message ?? 'Could not save.');
    }
    const rows = Object.entries(entries)
      .filter(([, e]) => e.sets || e.reps || e.load)
      .map(([itemId, e]) => ({
        log_id: log.id,
        item_id: itemId,
        sets_done: e.sets ? Number(e.sets) || null : null,
        reps_done: e.reps || null,
        load_used: e.load || null,
      }));
    if (rows.length) await supabase.from('item_logs').insert(rows);
    setSaving(false);
    notify('workout_log');
    router.back();
  };

  return (
    <Screen>
      <Heading>{workout.title}</Heading>
      <Body muted>Log what you actually did (optional), then tell your coach how it went.</Body>

      {groupWorkoutItems(items).map((g) => (
        <View key={g.key} style={{ gap: space.sm }}>
          <Heading>{g.title}</Heading>
          {g.items.map((item) => (
            <Card key={item.id}>
              <Body style={{ fontWeight: '700' }}>{item.exercise.name}</Body>
              <Body muted>Planned: {describePrescription(item) || 'see notes'}</Body>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Field label="Sets" keyboardType="number-pad" value={entries[item.id]?.sets ?? ''} onChangeText={(v) => set(item.id, 'sets', v)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Reps" value={entries[item.id]?.reps ?? ''} onChangeText={(v) => set(item.id, 'reps', v)} />
                </View>
                <View style={{ flex: 1.3 }}>
                  <Field label="Weight" placeholder="lb / band" value={entries[item.id]?.load ?? ''} onChangeText={(v) => set(item.id, 'load', v)} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ))}

      <Card>
        <Rating label="How hard was it?" value={effort} onChange={setEffort} max={10} lowLabel="Very easy" highLabel="Max effort" />
      </Card>
      <Card>
        <YesNo label="Did anything hurt (beyond normal muscle effort)?" value={hadPain} onChange={setHadPain} />
        {hadPain ? (
          <Field label="Where and when?" value={painNotes} onChangeText={setPainNotes} multiline placeholder="e.g. Left knee on the lunges, sharp, went away after" />
        ) : null}
      </Card>
      <Field label="Anything else for your coach?" value={notes} onChangeText={setNotes} multiline />
      {hadPain ? (
        <Body muted>If pain is severe or doesn’t go away, stop training and see a health professional.</Body>
      ) : null}
      <ErrorText message={error} />
      <Button title="Send to coach" onPress={save} loading={saving} />
    </Screen>
  );
}
