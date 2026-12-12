# BeeStrong

Virtual coaching app for BeeStrong LLC. One coach, adult clients (18+), iPhone and Android from one codebase.

## What's in it

**Clients**
- Sign in with Apple, Google, or email
- Onboarding: neutral 18+ age gate (birth date not stored), PAR-Q style health screen with "see your doctor" step, goals/equipment/days, consent to terms, assumption of risk and health-data use
- **Today**: assigned workouts (upcoming, missed, completed)
- **Workout**: warm-up → circuits → cool-down, each exercise with the coach's demo video, how-to cues and why it matters
- **After-workout check-in**: log sets/reps/weight, effort 1–10, pain yes/no + notes, message to coach; see coach's reply
- **Weekly check-in**: energy, sleep, stress, soreness, pain, wins, struggles, questions; history with coach replies
- **Coach** chat (long-press to report a message)
- **Account**: opt-in notifications, privacy/terms, contact support, sign out, delete account

**Coach**
- **Clients**: everyone sorted by what needs attention (pain flags first, then things to review, then unread messages)
- Client page: profile, health-screen flags, weekly check-ins, workout check-ins, assigned workouts
- Reply to check-ins; chat
- **Workout builder**: pick exercises from the library, set section/circuit, sets, reps, load, rest, notes; reorder; copy a previous workout
- **Library**: exercises with uploaded demo videos, cues and purpose

## Store compliance built in

| Requirement | Where |
|---|---|
| Sign in with Apple offered alongside Google (Apple 4.8) | `src/app/(auth)/sign-in.tsx`, `src/lib/auth.tsx` |
| In-app account deletion that deletes all data (Apple 5.1.1(v), Google Play) | Account tab → `supabase/functions/delete-account` |
| Revoke Sign in with Apple tokens on deletion | `supabase/functions/apple-token`, `_shared/apple.ts` |
| Web page for deletion requests (Google Play) | `website/delete-account.html` |
| Privacy policy link in app and store listing | `website/privacy.html`, linked on sign-in, onboarding, account |
| Medical disclaimer (Google Health apps, Apple 1.4.1) | onboarding + account; also put it in the store description |
| Report objectionable messages + published contact (Apple 1.2) | long-press in chat → `reports` table |
| Push notifications opt-in only, never contain health details (Apple 4.5.4) | `src/lib/push.ts`, `supabase/functions/notify` |
| No ads, no tracking → no App Tracking Transparency prompt | no analytics/ad SDKs; `NSPrivacyTracking: false` |
| iOS privacy manifest | `app.json` → `ios.privacyManifests` |
| Android photo picker instead of broad media permissions | `expo-image-picker` + `blockedPermissions` in `app.json` |
| Adults only (COPPA / state app-store age laws avoided) | onboarding age gate; set 18+ age rating in both stores |
| Each client sees only their own data | Postgres row-level security, `supabase/migrations/…_init.sql`, tested by `npm run test:db` |
| Accessibility | screen-reader labels/roles, 44pt touch targets, high-contrast dark theme |

## Checks

```bash
npm test          # app logic (age gate, screening, workout grouping, dates)
npm run test:db   # 38 database security checks
npm run typecheck
npx expo lint
```

## Setup (one time)

You need: the Apple Developer Program and a Google Play Console account (both enrolled as BeeStrong LLC), a Supabase account, and an Expo account.

1. **Supabase**: create a project. In SQL Editor, run `supabase/migrations/20261210000000_init.sql`.
   Copy Project URL + anon key into `.env` (see `.env.example`).
2. **Make yourself the coach**: sign up in the app once, then in Supabase SQL Editor run:
   ```sql
   begin;
   -- The profiles_role_guard trigger only lets service_role change roles; act as it for this transaction only.
   select set_config('request.jwt.claims', '{"role":"service_role"}', true);
   update public.profiles set role = 'coach'
     where id = (select id from auth.users where email = 'YOUR EMAIL')
     returning id, role;
   commit;
   ```
   It should return one row with role `coach`. Reload the app and it opens on Clients.
3. **Sign-in providers** (Supabase → Authentication → Providers):
   - Apple: in Apple Developer create a Sign in with Apple key (.p8), a Services ID, and enable Sign in with Apple on bundle id `pro.beestrong.app`. Add both the bundle id and Services ID as Client IDs.
   - Google: create OAuth client IDs in Google Cloud Console.
   - Add redirect URL `beestrong://auth-callback`.
4. **Server functions**: install the Supabase CLI, then
   ```bash
   supabase secrets set APPLE_TEAM_ID=... APPLE_KEY_ID=... APPLE_CLIENT_ID=pro.beestrong.app APPLE_PRIVATE_KEY="$(cat AuthKey.p8)"
   supabase functions deploy apple-token delete-account notify
   ```
5. **Website**: publish `website/` at beestrong.pro so `/privacy`, `/terms` and `/delete-account` work (or change `LEGAL_URLS` in `src/constants/theme.ts`). Have a Virginia attorney review the drafts first.
6. **Branding**: replace `assets/images/logo.png`, `icon.png`, `splash-icon.png` and the Android icon files with the Infinity Bee logo. The stores reject placeholder icons.
7. **Build and submit** (cloud builds, no Mac needed):
   ```bash
   npx eas-cli@latest init
   npx eas-cli@latest build --platform all --profile production
   npx eas-cli@latest submit --platform all
   ```
8. **For App Review**: create a demo client account (email + password) with a sample workout and check-in, plus a demo coach account, and enter both in App Store Connect and Play Console "App access".

## Not included yet

- Payments (decide what to sell first; RevenueCat for store subscriptions, Stripe for live 1:1 sessions)
- Community feed, teen clients, booking, nutrition
