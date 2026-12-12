// Sign in with Apple helpers: build the client secret JWT, exchange an
// authorization code for a refresh token, and revoke tokens on account deletion.
// Required env (set with `supabase secrets set`):
//   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_CLIENT_ID (the iOS bundle id), APPLE_PRIVATE_KEY (.p8 contents)
import { importPKCS8, SignJWT } from 'npm:jose@5';

const APPLE_AUTH = 'https://appleid.apple.com';

export function appleConfigured(): boolean {
  return ['APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_CLIENT_ID', 'APPLE_PRIVATE_KEY'].every((k) =>
    Boolean(Deno.env.get(k)),
  );
}

async function clientSecret(): Promise<string> {
  const key = await importPKCS8(Deno.env.get('APPLE_PRIVATE_KEY')!.replace(/\\n/g, '\n'), 'ES256');
  const now = Math.floor(Date.now() / 1000);
  return await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: Deno.env.get('APPLE_KEY_ID')! })
    .setIssuer(Deno.env.get('APPLE_TEAM_ID')!)
    .setIssuedAt(now)
    .setExpirationTime(now + 60 * 5)
    .setAudience(APPLE_AUTH)
    .setSubject(Deno.env.get('APPLE_CLIENT_ID')!)
    .sign(key);
}

export async function exchangeAuthorizationCode(code: string): Promise<string | null> {
  const res = await fetch(`${APPLE_AUTH}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('APPLE_CLIENT_ID')!,
      client_secret: await clientSecret(),
      code,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return typeof json.refresh_token === 'string' ? json.refresh_token : null;
}

export async function revokeRefreshToken(token: string): Promise<boolean> {
  const res = await fetch(`${APPLE_AUTH}/auth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('APPLE_CLIENT_ID')!,
      client_secret: await clientSecret(),
      token,
      token_type_hint: 'refresh_token',
    }),
  });
  return res.ok;
}
