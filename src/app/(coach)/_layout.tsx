import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

export default function CoachLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.bg },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="client/[id]" options={{ title: 'Client' }} />
      <Stack.Screen name="thread/[clientId]" options={{ title: 'Messages' }} />
      <Stack.Screen name="build/[clientId]" options={{ title: 'New workout' }} />
      <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
      <Stack.Screen name="review-checkin/[id]" options={{ title: 'Weekly check-in' }} />
      <Stack.Screen name="review-log/[id]" options={{ title: 'Workout check-in' }} />
      <Stack.Screen name="preview/[id]" options={{ title: 'Workout' }} />
    </Stack>
  );
}
