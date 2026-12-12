import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Body, Button, Card, ErrorText, Field, Heading, Loading, Pill, Screen, Title } from '@/components/ui';
import { formatShortDate } from '@/lib/dates';
import { notify, supabase } from '@/lib/supabase';
import type { Checkin } from '@/lib/types';

export default function ReviewCheckin() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [checkin, setCheckin] = useState<(Checkin & { client: { full_name: string | null } | null }) | null>(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('checkins')
      .select('*, client:profiles(full_name)')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        setCheckin(data as typeof checkin);
        setReply(data?.coach_reply ?? '');
      });
  }, [id]);

  if (!checkin) return <Loading />;

  const send = async () => {
    if (!reply.trim()) return setError('Write a reply first.');
    setSaving(true);
    const { error: dbError } = await supabase
      .from('checkins')
      .update({ coach_reply: reply.trim(), replied_at: new Date().toISOString() })
      .eq('id', checkin.id);
    setSaving(false);
    if (dbError) return setError(dbError.message);
    notify('reply', checkin.client_id);
    router.back();
  };

  return (
    <Screen>
      <Title>{checkin.client?.full_name ?? 'Client'}</Title>
      <Body muted>Week of {formatShortDate(checkin.week_start)} · {checkin.workouts_completed ?? 0} workouts completed</Body>
      <Card>
        <Body>Energy: {checkin.energy}/5</Body>
        <Body>Sleep: {checkin.sleep}/5</Body>
        <Body>Stress: {checkin.stress}/5</Body>
        <Body>Soreness: {checkin.soreness}/5</Body>
      </Card>
      {checkin.had_pain ? (
        <Card>
          <Pill text="Reported pain" tone="danger" />
          <Body>{checkin.pain_notes ?? 'No details given.'}</Body>
        </Card>
      ) : null}
      {checkin.wins ? (
        <Card>
          <Heading>Wins</Heading>
          <Body>{checkin.wins}</Body>
        </Card>
      ) : null}
      {checkin.struggles ? (
        <Card>
          <Heading>What was hard</Heading>
          <Body>{checkin.struggles}</Body>
        </Card>
      ) : null}
      {checkin.question ? (
        <Card>
          <Heading>Question</Heading>
          <Body>{checkin.question}</Body>
        </Card>
      ) : null}
      <Field label="Your reply" value={reply} onChangeText={setReply} multiline />
      <ErrorText message={error} />
      <Button title={checkin.coach_reply ? 'Update reply' : 'Send reply'} onPress={send} loading={saving} />
    </Screen>
  );
}
