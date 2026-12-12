import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

import { MEDICAL_DISCLAIMER } from '@/components/legal-links';
import { Body, Button, Card, ErrorText, Field, Heading, Screen, Title } from '@/components/ui';
import { LEGAL_URLS, SUPPORT_EMAIL } from '@/constants/theme';
import { deleteAccount, useAuth } from '@/lib/auth';
import { disablePushNotifications, enablePushNotifications } from '@/lib/push';
import { supabase } from '@/lib/supabase';

export function AccountScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pushOn = Boolean(profile?.push_token);
  const isCoach = profile?.role === 'coach';

  if (!session || !profile) return null;

  const saveName = async () => {
    setSaving(true);
    await supabase.from('profiles').update({ full_name: name.trim() || null }).eq('id', session.user.id);
    setSaving(false);
    refreshProfile();
  };

  const togglePush = async () => {
    setError(null);
    if (pushOn) {
      await disablePushNotifications(session.user.id);
    } else {
      const ok = await enablePushNotifications(session.user.id);
      if (!ok) setError('Notifications are off. You can turn them on in your phone’s Settings.');
    }
    refreshProfile();
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account, workouts, logs, check-ins and messages. It cannot be undone.' +
        (Platform.OS === 'ios'
          ? '\n\nIf you have a subscription through Apple, cancel it in Settings › Apple ID › Subscriptions. Deleting your account does not cancel billing.'
          : '\n\nIf you have a subscription through Google Play, cancel it in the Play Store. Deleting your account does not cancel billing.'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not delete your account. Please contact support.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Title>Account</Title>
      <Card>
        <Field label="Name" value={name} onChangeText={setName} onEndEditing={saveName} />
        <Body muted>{session.user.email ?? 'Signed in'}</Body>
        {saving ? <Body muted>Saving…</Body> : null}
      </Card>

      <Card>
        <Heading>Notifications</Heading>
        <Body muted>
          {isCoach
            ? 'Get a heads-up when a client checks in, finishes a workout or messages you.'
            : 'Get a heads-up when your coach replies or adds a workout. Notifications never include your health details.'}
        </Body>
        <Button title={pushOn ? 'Turn off notifications' : 'Turn on notifications'} variant="secondary" onPress={togglePush} />
      </Card>

      {!isCoach ? (
        <Card>
          <Heading>Health & safety</Heading>
          <Body muted>{MEDICAL_DISCLAIMER}</Body>
        </Card>
      ) : null}

      <Card>
        <Heading>Help & legal</Heading>
        <Button title="Contact support" variant="ghost" onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
        <Button title="Privacy Policy" variant="ghost" onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)} />
        <Button title="Terms of Use" variant="ghost" onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.terms)} />
      </Card>

      <ErrorText message={error} />
      <Button title="Sign out" variant="secondary" onPress={signOut} />
      {!isCoach ? (
        <Button title="Delete account" variant="danger" onPress={confirmDelete} loading={deleting} />
      ) : null}
    </Screen>
  );
}
