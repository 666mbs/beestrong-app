// Sends a push notification to the other side of a coaching relationship.
// Notification text is always generic: it never contains message bodies,
// pain notes or any other health detail (App Store 4.5.4, FTC HBNR caution).
import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';

const TEXT: Record<string, { title: string; body: string }> = {
  message: { title: 'BeeStrong', body: 'You have a new message.' },
  checkin: { title: 'BeeStrong', body: 'A client submitted a check-in.' },
  workout_log: { title: 'BeeStrong', body: 'A client finished a workout.' },
  reply: { title: 'BeeStrong', body: 'Your coach replied to your check-in.' },
  workout: { title: 'BeeStrong', body: 'Your coach added a new workout.' },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { kind, clientId } = await req.json().catch(() => ({}));
  const text = TEXT[kind as string];
  if (!text) return json({ error: 'unknown kind' }, 400);

  const admin = adminClient();
  const { data: sender } = await admin.from('profiles').select('role').eq('id', user.id).single();

  let recipientId: string | null = null;
  if (sender?.role === 'coach') {
    if (typeof clientId !== 'string') return json({ error: 'missing clientId' }, 400);
    recipientId = clientId;
  } else {
    const { data: coach } = await admin.from('profiles').select('id').eq('role', 'coach').limit(1).single();
    recipientId = coach?.id ?? null;
  }
  if (!recipientId) return json({ sent: false });

  const { data: recipient } = await admin
    .from('profiles')
    .select('push_token')
    .eq('id', recipientId)
    .single();
  if (!recipient?.push_token) return json({ sent: false });

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: recipient.push_token, ...text, sound: 'default' }),
  });
  return json({ sent: res.ok });
});
