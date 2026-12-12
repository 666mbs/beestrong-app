import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { ExerciseVideo } from '@/components/exercise-video';
import { Body, Button, Card, ErrorText, Field, Heading, Loading, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase, VIDEO_BUCKET } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';

export default function EditExercise() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { session } = useAuth();
  const [loaded, setLoaded] = useState(isNew);
  const [name, setName] = useState('');
  const [cues, setCues] = useState('');
  const [purpose, setPurpose] = useState('');
  const [equipment, setEquipment] = useState('');
  const [videoPath, setVideoPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isNew) return;
    supabase
      .from('exercises')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        const e = data as Exercise | null;
        if (e) {
          setName(e.name);
          setCues(e.cues ?? '');
          setPurpose(e.purpose ?? '');
          setEquipment(e.equipment ?? '');
          setVideoPath(e.video_path);
        }
        setLoaded(true);
      });
  }, [id, isNew]);

  if (!loaded || !session) return <Loading />;

  const pickVideo = async () => {
    setError(null);
    // Uses the system photo picker: no broad media-library permission needed.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: true,
      videoMaxDuration: 120,
      quality: 1,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const ext = (asset.fileName?.split('.').pop() ?? asset.uri.split('.').pop() ?? 'mp4').toLowerCase();
      const contentType = asset.mimeType ?? (ext === 'mov' ? 'video/quicktime' : 'video/mp4');
      const path = `${session.user.id}/${Date.now()}.${ext}`;
      const bytes = await new File(asset.uri).arrayBuffer();
      const { error: upError } = await supabase.storage.from(VIDEO_BUCKET).upload(path, bytes, { contentType });
      if (upError) throw upError;
      if (videoPath) await supabase.storage.from(VIDEO_BUCKET).remove([videoPath]);
      setVideoPath(path);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!name.trim()) return setError('Give the exercise a name.');
    setSaving(true);
    const row = {
      coach_id: session.user.id,
      name: name.trim(),
      cues: cues.trim() || null,
      purpose: purpose.trim() || null,
      equipment: equipment.trim() || null,
      video_path: videoPath,
    };
    const { error: dbError } = isNew
      ? await supabase.from('exercises').insert(row)
      : await supabase.from('exercises').update(row).eq('id', id);
    setSaving(false);
    if (dbError) return setError(dbError.message);
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete exercise?', 'This only works if it is not used in any workout.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error: dbError } = await supabase.from('exercises').delete().eq('id', id);
          if (dbError) return setError('This exercise is used in a workout, so it can’t be deleted.');
          if (videoPath) await supabase.storage.from(VIDEO_BUCKET).remove([videoPath]);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Goblet squat" />
      <Card>
        <Heading>Demo video</Heading>
        <Body muted>Short clips (10–60 seconds) work best. Film from the side so form is easy to see.</Body>
        <ExerciseVideo path={videoPath} label={name || 'exercise'} />
        <Button
          title={videoPath ? 'Replace video' : 'Choose video'}
          variant="secondary"
          onPress={pickVideo}
          loading={uploading}
        />
      </Card>
      <Field label="How to do it (cues)" value={cues} onChangeText={setCues} multiline placeholder="Feet grounded, sit between your hips, chest tall" />
      <Field label="Why we do it" value={purpose} onChangeText={setPurpose} multiline placeholder="Builds leg strength and teaches a safe squat pattern" />
      <Field label="Equipment" value={equipment} onChangeText={setEquipment} placeholder="Dumbbell or kettlebell" />
      <ErrorText message={error} />
      <Button title="Save" onPress={save} loading={saving} disabled={uploading} />
      {!isNew ? <Button title="Delete exercise" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
