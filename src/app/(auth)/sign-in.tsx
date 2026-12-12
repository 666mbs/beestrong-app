import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LegalLinks } from '@/components/legal-links';
import { Body, Button, ErrorText, styles } from '@/components/ui';
import { colors, font, radius, space } from '@/constants/theme';
import { appleSignInAvailable, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { supabaseConfigured } from '@/lib/supabase';

export default function SignIn() {
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    appleSignInAvailable().then(setAppleAvailable);
  }, []);

  const run = async (which: 'apple' | 'google') => {
    setError(null);
    setBusy(which);
    try {
      await (which === 'apple' ? signInWithApple() : signInWithGoogle());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { padding: space.xl, justifyContent: 'space-between' }]}>
      <View style={{ alignItems: 'center', gap: space.lg, marginTop: space.xxl * 2 }}>
        <Image
          source={require('@/assets/images/logo.png')}
          style={{ width: 120, height: 120 }}
          contentFit="contain"
          accessibilityLabel="BeeStrong logo"
        />
        <Text style={{ color: colors.text, fontSize: 34, fontWeight: '900', letterSpacing: 4 }}>BEESTRONG</Text>
        <Body muted style={{ textAlign: 'center' }}>
          Virtual coaching with Coach Luna. Your plan, your demo videos and your check-ins, all in one place.
        </Body>
      </View>

      <View style={{ gap: space.md }}>
        {!supabaseConfigured ? (
          <ErrorText message="App is not connected to its server yet. Add the Supabase keys to .env (see README)." />
        ) : null}
        <ErrorText message={error} />

        {appleAvailable && Platform.OS === 'ios' ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={radius.md}
            style={{ height: 50, width: '100%' }}
            onPress={() => run('apple')}
          />
        ) : appleAvailable ? (
          <Button title="Continue with Apple" variant="secondary" loading={busy === 'apple'} onPress={() => run('apple')} />
        ) : null}

        <Button title="Continue with Google" variant="secondary" loading={busy === 'google'} onPress={() => run('google')} />
        <Button title="Continue with email" variant="ghost" onPress={() => router.push('/email')} />

        <Text style={{ color: colors.textMuted, fontSize: font.sm, textAlign: 'center' }}>
          BeeStrong is for adults 18 and older. By continuing you agree to our Terms of Use and Privacy Policy.
        </Text>
        <LegalLinks />
      </View>
    </SafeAreaView>
  );
}
