import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { MessageThread } from '@/components/message-thread';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function CoachThread() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const { session } = useAuth();
  const [name, setName] = useState('Messages');

  useEffect(() => {
    supabase
      .from('profiles')
      .select('full_name')
      .eq('id', clientId)
      .single()
      .then(({ data }) => data?.full_name && setName(data.full_name));
  }, [clientId]);

  if (!session || !clientId) return <Loading />;
  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <MessageThread clientId={clientId} userId={session.user.id} isCoach />
    </>
  );
}
