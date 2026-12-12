import { Redirect } from 'expo-router';

import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';

/** Sends each user to the right place: sign-in, onboarding, client home or coach home. */
export default function Index() {
  const { session, profile, loading } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  if (!profile) return <Loading />;
  if (profile.role === 'coach') return <Redirect href="/clients" />;
  if (!profile.onboarded_at) return <Redirect href="/onboarding" />;
  return <Redirect href="/today" />;
}
