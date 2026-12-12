import { useState } from 'react';
import { View } from 'react-native';

import { Body, Button, ErrorText, Field, Screen } from '@/components/ui';
import { space } from '@/constants/theme';
import { signInWithEmail, signUpWithEmail } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function EmailAuth() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setInfo(null);
    if (!email.includes('@')) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        if (!name.trim()) throw new Error('Enter your name.');
        const { needsConfirmation } = await signUpWithEmail(email, password, name);
        if (needsConfirmation) setInfo('Check your email to confirm your account, then sign in.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!email.includes('@')) return setError('Enter your email above first.');
    await supabase.auth.resetPasswordForEmail(email.trim());
    setInfo('If that email has an account, a reset link is on its way.');
  };

  return (
    <Screen>
      {mode === 'signup' ? (
        <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
      ) : null}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        textContentType={mode === 'signin' ? 'password' : 'newPassword'}
        hint={mode === 'signup' ? 'At least 8 characters.' : undefined}
      />
      <ErrorText message={error} />
      {info ? <Body muted>{info}</Body> : null}
      <View style={{ gap: space.sm }}>
        <Button title={mode === 'signin' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
        <Button
          title={mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
          variant="ghost"
          onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
        />
        {mode === 'signin' ? <Button title="Forgot password?" variant="ghost" onPress={resetPassword} /> : null}
      </View>
    </Screen>
  );
}
