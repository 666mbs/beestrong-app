// Permanently deletes the caller's account and all of their data
// (App Store 5.1.1(v), Google Play account deletion policy).
// 1. Revoke Sign in with Apple tokens (if the user signed in with Apple).
// 2. Delete the auth user; every table cascades from profiles -> auth.users.
import { appleConfigured, revokeRefreshToken } from '../_shared/apple.ts';
import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const admin = adminClient();

  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role === 'coach') {
    // Deleting the coach would wipe every client's program. Must be done deliberately by hand.
    return json({ error: 'The coach account must be deleted from the Supabase dashboard.' }, 400);
  }

  const { data: apple } = await admin
    .from('apple_tokens')
    .select('refresh_token')
    .eq('user_id', user.id)
    .maybeSingle();
  if (apple?.refresh_token && appleConfigured()) {
    await revokeRefreshToken(apple.refresh_token);
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json({ error: error.message }, 500);
  return json({ deleted: true });
});
