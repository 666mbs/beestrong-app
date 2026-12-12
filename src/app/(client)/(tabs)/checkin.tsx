import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { Body, Button, Card, ErrorText, Field, Heading, Pill, Rating, Screen, Title, YesNo } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { formatShortDate, parseISODate, toISODate, weekStart } from '@/lib/dates';
import { notify, supabase } from '@/lib/supabase';
import type { Checkin } from '@/lib/types';

/** Weekly check-in: how the week went, plus history with coach replies. */
export default function WeeklyCheckin() {
  const { session } = useAuth();
  const thisWeek = weekStart();
  const [history, setHistory] = useState<Checkin[]>([]);
  const [current, setCurrent] = useState<Checkin | null>(null);
  const [editing, setEditing] = useState(false);

  const [energy, setEnergy] = useState<number | null>(null);
  const [sleep, setSleep] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [soreness, setSoreness] = useState<number | null>(null);
  const [hadPain, setHadPain] = useState<boolean | undefined>(undefined);
  const [painNotes, setPainNotes] = useState('');
  const [wins, setWins] = useState('');
  const [struggles, setStruggles] = useState('');
  const [question, setQuestion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase
      .from('checkins')
      .select('*')
      .eq('client_id', session.user.id)
      .order('week_start', { ascending: false })
      .limit(12);
    const rows = (data as Checkin[]) ?? [];
    setHistory(rows.filter((c) => c.week_start !== thisWeek));
    setCurrent(rows.find((c) => c.week_start === thisWeek) ?? null);
  }, [session, thisWeek]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const startEdit = () => {
    if (current) {
      setEnergy(current.energy);
      setSleep(current.sleep);
      setStress(current.stress);
      setSoreness(current.soreness);
      setHadPain(current.had_pain);
      setPainNotes(current.pain_notes ?? '');
      setWins(current.wins ?? '');
      setStruggles(current.struggles ?? '');
      setQuestion(current.question ?? '');
    }
    setEditing(true);
  };

  const submit = async () => {
    if (!session) return;
    setError(null);
    if (!energy || !sleep || !stress || !soreness) return setError('Please rate energy, sleep, stress and soreness.');
    if (hadPain === undefined) return setError('Let your coach know if anything hurt this week.');
    setSaving(true);

    const weekEnd = parseISODate(thisWeek);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const { count } = await supabase
      .from('workout_logs')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', session.user.id)
      .gte('completed_at', parseISODate(thisWeek).toISOString())
      .lt('completed_at', weekEnd.toISOString());

    const { error: dbError } = await supabase.from('checkins').upsert(
      {
        client_id: session.user.id,
        week_start: thisWeek,
        energy,
        sleep,
        stress,
        soreness,
        workouts_completed: count ?? 0,
        had_pain: hadPain,
        pain_notes: hadPain ? painNotes.trim() || null : null,
        wins: wins.trim() || null,
        struggles: struggles.trim() || null,
        question: question.trim() || null,
      },
      { onConflict: 'client_id,week_start' },
    );
    setSaving(false);
    if (dbError) return setError(dbError.message);
    setEditing(false);
    notify('checkin');
    load();
  };

  const showForm = editing || !current;

  return (
    <Screen>
      <Title>Weekly check-in</Title>
      <Body muted>Week of {formatShortDate(thisWeek)}</Body>

      {showForm ? (
        <>
          <Card>
            <Rating label="Energy" value={energy} onChange={setEnergy} lowLabel="Drained" highLabel="Great" />
          </Card>
          <Card>
            <Rating label="Sleep" value={sleep} onChange={setSleep} lowLabel="Poor" highLabel="Great" />
          </Card>
          <Card>
            <Rating label="Stress" value={stress} onChange={setStress} lowLabel="Low" highLabel="Very high" />
          </Card>
          <Card>
            <Rating label="Soreness" value={soreness} onChange={setSoreness} lowLabel="None" highLabel="Very sore" />
          </Card>
          <Card>
            <YesNo label="Any pain or injury this week?" value={hadPain} onChange={setHadPain} />
            {hadPain ? <Field label="Tell your coach more" value={painNotes} onChangeText={setPainNotes} multiline /> : null}
          </Card>
          <Field label="Wins this week" value={wins} onChangeText={setWins} multiline placeholder="What went well?" />
          <Field label="What was hard?" value={struggles} onChangeText={setStruggles} multiline />
          <Field label="Questions for your coach" value={question} onChangeText={setQuestion} multiline />
          <ErrorText message={error} />
          <Button title={current ? 'Update check-in' : 'Send check-in'} onPress={submit} loading={saving} />
        </>
      ) : (
        <CheckinCard checkin={current} onEdit={current.coach_reply ? undefined : startEdit} />
      )}

      {history.length ? <Heading>Past weeks</Heading> : null}
      {history.map((c) => (
        <CheckinCard key={c.id} checkin={c} />
      ))}
    </Screen>
  );
}

function CheckinCard({ checkin, onEdit }: { checkin: Checkin; onEdit?: () => void }) {
  return (
    <Card>
      <Heading>Week of {formatShortDate(checkin.week_start)}</Heading>
      <Body muted>
        Energy {checkin.energy}/5 · Sleep {checkin.sleep}/5 · Stress {checkin.stress}/5 · Soreness {checkin.soreness}/5
      </Body>
      <Body muted>Workouts completed: {checkin.workouts_completed ?? 0}</Body>
      {checkin.had_pain ? <Pill text="Reported pain" tone="danger" /> : null}
      {checkin.coach_reply ? (
        <>
          <Heading>Coach reply</Heading>
          <Body>{checkin.coach_reply}</Body>
        </>
      ) : (
        <Body muted>Sent {formatShortDate(toISODate(new Date(checkin.created_at)))}. Waiting for your coach.</Body>
      )}
      {onEdit ? <Button title="Edit" variant="secondary" onPress={onEdit} /> : null}
    </Card>
  );
}
