import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Body, Button, Card, ErrorText, Field, Heading, Screen, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { toISODate } from '@/lib/dates';
import { notify, supabase } from '@/lib/supabase';
import type { Exercise, WorkoutItem } from '@/lib/types';
import type { Section } from '@/lib/workout';

type Draft = {
  key: string;
  exercise: Exercise;
  section: Section;
  block_label: string;
  sets: string;
  reps: string;
  load: string;
  rest: string;
  notes: string;
};

const SECTIONS: { value: Section; label: string }[] = [
  { value: 'warmup', label: 'Warm-up' },
  { value: 'main', label: 'Main' },
  { value: 'cooldown', label: 'Cool-down' },
];

let keySeq = 0;
const newKey = () => `k${keySeq++}`;

export default function BuildWorkout() {
  const { clientId, copyFrom } = useLocalSearchParams<{ clientId: string; copyFrom?: string }>();
  const { session } = useAuth();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toISODate(new Date()));
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Draft[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('exercises')
      .select('*')
      .order('name')
      .then(({ data }) => setLibrary((data as Exercise[]) ?? []));
  }, []);

  // "Copy as new workout": prefill from an existing workout.
  useEffect(() => {
    if (!copyFrom) return;
    (async () => {
      const [{ data: w }, { data: it }] = await Promise.all([
        supabase.from('workouts').select('*').eq('id', copyFrom).single(),
        supabase.from('workout_items').select('*, exercise:exercises(*)').eq('workout_id', copyFrom).order('position'),
      ]);
      if (w) {
        setTitle(w.title);
        setNotes(w.coach_notes ?? '');
      }
      setItems(
        ((it as (WorkoutItem & { exercise: Exercise })[]) ?? []).map((i) => ({
          key: newKey(),
          exercise: i.exercise,
          section: i.section,
          block_label: i.block_label ?? '',
          sets: i.sets?.toString() ?? '',
          reps: i.reps ?? '',
          load: i.load ?? '',
          rest: i.rest ?? '',
          notes: i.notes ?? '',
        })),
      );
    })();
  }, [copyFrom]);

  const add = (exercise: Exercise) => {
    const last = items[items.length - 1];
    setItems((xs) => [
      ...xs,
      {
        key: newKey(),
        exercise,
        section: last?.section ?? 'main',
        block_label: last?.block_label ?? '',
        sets: '',
        reps: '',
        load: '',
        rest: '',
        notes: '',
      },
    ]);
    setPicking(false);
    setSearch('');
  };

  const update = (key: string, patch: Partial<Draft>) =>
    setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const move = (index: number, dir: -1 | 1) =>
    setItems((xs) => {
      const j = index + dir;
      if (j < 0 || j >= xs.length) return xs;
      const copy = [...xs];
      [copy[index], copy[j]] = [copy[j], copy[index]];
      return copy;
    });
  const removeItem = (key: string) => setItems((xs) => xs.filter((x) => x.key !== key));

  const save = async () => {
    if (!session || !clientId) return;
    setError(null);
    if (!title.trim()) return setError('Give the workout a title.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Date must look like 2026-12-14.');
    if (items.length === 0) return setError('Add at least one exercise.');
    setSaving(true);
    const { data: workout, error: wError } = await supabase
      .from('workouts')
      .insert({ coach_id: session.user.id, client_id: clientId, title: title.trim(), coach_notes: notes.trim() || null, scheduled_for: date })
      .select()
      .single();
    if (wError || !workout) {
      setSaving(false);
      return setError(wError?.message ?? 'Could not save.');
    }
    const { error: iError } = await supabase.from('workout_items').insert(
      items.map((d, position) => ({
        workout_id: workout.id,
        exercise_id: d.exercise.id,
        section: d.section,
        block_label: d.block_label.trim() || null,
        position,
        sets: d.sets ? Number(d.sets) || null : null,
        reps: d.reps.trim() || null,
        load: d.load.trim() || null,
        rest: d.rest.trim() || null,
        notes: d.notes.trim() || null,
      })),
    );
    setSaving(false);
    if (iError) {
      await supabase.from('workouts').delete().eq('id', workout.id);
      return setError(iError.message);
    }
    notify('workout', clientId);
    router.back();
  };

  const q = search.trim().toLowerCase();
  const matches = q ? library.filter((e) => e.name.toLowerCase().includes(q)) : library;

  return (
    <Screen>
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Lower body strength" />
      <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
      <Field label="Notes for the client" value={notes} onChangeText={setNotes} multiline placeholder="Focus on slow lowering today." />

      {items.map((d, index) => (
        <Card key={d.key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Heading>{`${index + 1}. ${d.exercise.name}`}</Heading>
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              <SmallButton label="↑" a11y="Move up" onPress={() => move(index, -1)} />
              <SmallButton label="↓" a11y="Move down" onPress={() => move(index, 1)} />
              <SmallButton label="✕" a11y="Remove" onPress={() => removeItem(d.key)} />
            </View>
          </View>
          <View style={styles.chipRow}>
            {SECTIONS.map((s) => (
              <Pressable
                key={s.value}
                onPress={() => update(d.key, { section: s.value })}
                accessibilityRole="radio"
                accessibilityState={{ selected: d.section === s.value }}
                style={[styles.chip, d.section === s.value && styles.chipSelected]}>
                <Text style={[styles.chipText, d.section === s.value && { color: colors.accentText }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
          {d.section === 'main' ? (
            <Field label="Group (optional)" value={d.block_label} onChangeText={(v) => update(d.key, { block_label: v })} placeholder="Circuit 1" />
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Field label="Sets" value={d.sets} onChangeText={(v) => update(d.key, { sets: v })} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1.3 }}>
              <Field label="Reps / time" value={d.reps} onChangeText={(v) => update(d.key, { reps: v })} placeholder="8-12" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1.3 }}>
              <Field label="Load" value={d.load} onChangeText={(v) => update(d.key, { load: v })} placeholder="20 lb / Red band" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Rest" value={d.rest} onChangeText={(v) => update(d.key, { rest: v })} placeholder="60s" />
            </View>
          </View>
          <Field label="Note" value={d.notes} onChangeText={(v) => update(d.key, { notes: v })} placeholder="Each side" />
        </Card>
      ))}

      {picking ? (
        <Card>
          <Heading>Add from library</Heading>
          <Field label="Search" value={search} onChangeText={setSearch} autoFocus />
          {matches.length === 0 ? (
            <Body muted>No exercises found. Add them in the Library tab first.</Body>
          ) : (
            matches.slice(0, 30).map((e) => <Button key={e.id} title={e.name} variant="secondary" onPress={() => add(e)} />)
          )}
          <Button title="Cancel" variant="ghost" onPress={() => setPicking(false)} />
        </Card>
      ) : (
        <Button title="Add exercise" variant="secondary" onPress={() => setPicking(true)} />
      )}

      <ErrorText message={error} />
      <Button title="Assign workout" onPress={save} loading={saving} />
    </Screen>
  );
}

function SmallButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={6}
      style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
