import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Body, Button, Card, Empty, Field, Heading, styles, Title } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';

export default function Library() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      supabase
        .from('exercises')
        .select('*')
        .order('name')
        .then(({ data }) => setExercises((data as Exercise[]) ?? []));
    }, []),
  );

  const q = query.trim().toLowerCase();
  const shown = q ? exercises.filter((e) => `${e.name} ${e.equipment ?? ''}`.toLowerCase().includes(q)) : exercises;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 }}>
      <Title>Exercise library</Title>
      <Body muted>Record each movement once, then reuse it in any client’s workout.</Body>
      <Button title="Add exercise" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: 'new' } })} />
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Squat, band, kettlebell…" />
      {shown.length === 0 ? <Empty title={q ? 'No matches' : 'Your library is empty'} body={q ? undefined : 'Add your first exercise and demo video.'} /> : null}
      {shown.map((e) => (
        <Card key={e.id} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Ionicons
              name={e.video_path ? 'videocam' : 'videocam-off-outline'}
              size={18}
              color={e.video_path ? colors.accent : colors.textMuted}
              accessibilityLabel={e.video_path ? 'Has video' : 'No video yet'}
            />
            <Heading>{e.name}</Heading>
          </View>
          {e.equipment ? <Body muted>{e.equipment}</Body> : null}
        </Card>
      ))}
    </ScrollView>
  );
}
