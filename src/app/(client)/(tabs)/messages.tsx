import { MessageThread } from '@/components/message-thread';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function ClientMessages() {
  const { session } = useAuth();
  if (!session) return <Loading />;
  return <MessageThread clientId={session.user.id} userId={session.user.id} isCoach={false} />;
}
