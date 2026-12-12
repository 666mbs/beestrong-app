// Called once after native Sign in with Apple. Exchanges the one-time
// authorization code for a refresh token and stores it server-side so the
// account can be revoked with Apple when the user deletes their account.
import { appleConfigured, exchangeAuthorizationCode } from '../_shared/apple.ts';
import { adminClient, corsHeaders, json, requireUser } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!appleConfigured()) return json({ stored: false, reason: 'apple not configured' });

  const { authorizationCode } = await req.json().catch(() => ({}));
  if (typeof authorizationCode !== 'string') return json({ error: 'missing code' }, 400);

  const refreshToken = await exchangeAuthorizationCode(authorizationCode);
  if (!refreshToken) return json({ stored: false }, 502);

  const { error } = await adminClient()
    .from('apple_tokens')
    .upsert({ user_id: user.id, refresh_token: refreshToken });
  return error ? json({ error: error.message }, 500) : json({ stored: true });
});
