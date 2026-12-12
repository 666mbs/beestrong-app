// Runs the BeeStrong migration against an embedded Postgres with minimal Supabase stubs,
// then checks row-level security behaves as intended for coach and clients.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const migration = readFileSync(process.argv[2], 'utf8');
const db = new PGlite();

await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create publication supabase_realtime;
`);
await db.exec(migration);
await db.exec(`
  grant usage on schema public, auth, storage to authenticated;
  grant all on all tables in schema public to authenticated;
  grant all on all tables in schema storage to authenticated;
  grant execute on all functions in schema auth to authenticated;
`);

const COACH = '00000000-0000-0000-0000-00000000000c';
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';

let failures = 0;
const ok = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};

async function as(user, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user ?? ''}', false);
    select set_config('request.jwt.claim.role', '${user ? 'authenticated' : 'service_role'}', false);`);
  if (user) await db.exec('set role authenticated');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
const rejects = async (fn) => {
  try {
    await fn();
    return false;
  } catch {
    return true;
  }
};

// Setup (as service role / superuser)
await as(null, async () => {
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Coach Luna"}'), ($2, '{"name":"Ana"}'), ($3, '{}')`, [COACH, A, B]);
  await db.query(`update public.profiles set role = 'coach' where id = $1`, [COACH]);
});
const profiles = (await db.query('select id, role, full_name from public.profiles order by id')).rows;
ok('profiles auto-created for new users', profiles.length === 3);
ok('profile name copied from sign-up metadata', profiles.find((p) => p.id === A).full_name === 'Ana');

ok('client cannot promote self to coach', await as(A, () => rejects(() => db.query(`update public.profiles set role='coach' where id=$1`, [A]))));
ok('client can update own name', await as(A, async () => (await db.query(`update public.profiles set full_name='Ana B' where id=$1`, [A])).affectedRows === 1));
ok('client cannot update another profile', await as(A, async () => (await db.query(`update public.profiles set full_name='x' where id=$1`, [B])).affectedRows === 0));
ok('client sees only own profile + coach', await as(A, async () => (await db.query('select id from public.profiles')).rows.length === 2));
ok('coach sees all profiles', await as(COACH, async () => (await db.query('select id from public.profiles')).rows.length === 3));

ok('client cannot create exercises', await as(A, () => rejects(() => db.query(`insert into public.exercises (coach_id, name) values ($1,'x')`, [A]))));
const exId = await as(COACH, async () => (await db.query(`insert into public.exercises (coach_id, name) values ($1, 'Goblet squat') returning id`, [COACH])).rows[0].id);
ok('coach creates exercise', Boolean(exId));
ok('client can read library', await as(A, async () => (await db.query('select id from public.exercises')).rows.length === 1));

const wId = await as(COACH, async () => {
  const w = (await db.query(`insert into public.workouts (coach_id, client_id, title) values ($1,$2,'Lower body') returning id`, [COACH, A])).rows[0].id;
  await db.query(`insert into public.workout_items (workout_id, exercise_id, sets, reps) values ($1,$2,3,'10')`, [w, exId]);
  return w;
});
ok('client A sees own workout', await as(A, async () => (await db.query('select id from public.workouts')).rows.length === 1));
ok('client A sees workout items', await as(A, async () => (await db.query('select id from public.workout_items')).rows.length === 1));
ok('client B cannot see A’s workout', await as(B, async () => (await db.query('select id from public.workouts')).rows.length === 0));
ok('client B cannot see A’s items', await as(B, async () => (await db.query('select id from public.workout_items')).rows.length === 0));
ok('client cannot create workouts', await as(A, () => rejects(() => db.query(`insert into public.workouts (coach_id, client_id, title) values ($1,$2,'x')`, [COACH, A]))));

ok('B cannot log against A’s workout', await as(B, () => rejects(() => db.query(`insert into public.workout_logs (workout_id, client_id, effort) values ($1,$2,5)`, [wId, B]))));
const logId = await as(A, async () => (await db.query(`insert into public.workout_logs (workout_id, client_id, effort, had_pain, pain_notes) values ($1,$2,7,true,'knee') returning id`, [wId, A])).rows[0].id);
ok('A logs own workout', Boolean(logId));
ok('A cannot write a coach reply on own log', await as(A, () => rejects(() => db.query(`update public.workout_logs set coach_reply='great' where id=$1`, [logId]))));
ok('coach replies to log', await as(COACH, async () => (await db.query(`update public.workout_logs set coach_reply='Nice work' where id=$1`, [logId])).affectedRows === 1));
ok('B cannot read A’s logs', await as(B, async () => (await db.query('select id from public.workout_logs')).rows.length === 0));

const ciId = await as(A, async () => (await db.query(`insert into public.checkins (client_id, week_start, energy, sleep, stress, soreness) values ($1,'2026-12-07',4,3,2,2) returning id`, [A])).rows[0].id);
ok('A submits weekly check-in', Boolean(ciId));
ok('A cannot check in as B', await as(A, () => rejects(() => db.query(`insert into public.checkins (client_id, week_start) values ($1,'2026-12-07')`, [B]))));
ok('A cannot reply to own check-in', await as(A, () => rejects(() => db.query(`update public.checkins set coach_reply='x' where id=$1`, [ciId]))));
ok('coach replies to check-in', await as(COACH, async () => (await db.query(`update public.checkins set coach_reply='Keep going' where id=$1`, [ciId])).affectedRows === 1));
ok('B cannot see A’s check-ins', await as(B, async () => (await db.query('select id from public.checkins')).rows.length === 0));

const mId = await as(A, async () => (await db.query(`insert into public.messages (client_id, sender_id, body) values ($1,$1,'Hi coach') returning id`, [A])).rows[0].id);
ok('A messages coach', Boolean(mId));
ok('coach messages A', await as(COACH, async () => (await db.query(`insert into public.messages (client_id, sender_id, body) values ($1,$2,'Hi Ana')`, [A, COACH])).affectedRows === 1));
ok('B cannot post into A’s thread', await as(B, () => rejects(() => db.query(`insert into public.messages (client_id, sender_id, body) values ($1,$2,'hey')`, [A, B]))));
ok('B cannot read A’s thread', await as(B, async () => (await db.query('select id from public.messages')).rows.length === 0));
ok('messages cannot be edited', await as(COACH, () => rejects(() => db.query(`update public.messages set body='edited' where id=$1`, [mId]))));
ok('coach can mark message read', await as(COACH, async () => (await db.query(`update public.messages set read_at=now() where id=$1`, [mId])).affectedRows === 1));
ok('A can report a message', await as(A, async () => (await db.query(`insert into public.reports (reporter_id, message_id, reason) values ($1,$2,'test')`, [A, mId])).affectedRows === 1));
ok('A cannot read reports', await as(A, async () => (await db.query('select id from public.reports')).rows.length === 0));
ok('apple_tokens hidden from users', await as(A, async () => (await db.query('select * from public.apple_tokens')).rows.length === 0));

ok('client cannot upload videos', await as(A, () => rejects(() => db.query(`insert into storage.objects (bucket_id, name) values ('exercise-videos','x.mp4')`))));
ok('coach can upload videos', await as(COACH, async () => (await db.query(`insert into storage.objects (bucket_id, name) values ('exercise-videos','c/1.mp4')`)).affectedRows === 1));
ok('client can view videos', await as(A, async () => (await db.query(`select id from storage.objects`)).rows.length === 1));

// Account deletion: deleting the auth user removes everything.
await as(null, () => db.query('delete from auth.users where id=$1', [A]));
const left = await db.query(`select
  (select count(*) from public.profiles where id=$1) +
  (select count(*) from public.workouts where client_id=$1) +
  (select count(*) from public.workout_logs where client_id=$1) +
  (select count(*) from public.checkins where client_id=$1) +
  (select count(*) from public.messages where client_id=$1) +
  (select count(*) from public.reports where reporter_id=$1) as n`, [A]);
ok('deleting account removes all of the client’s data', Number(left.rows[0].n) === 0);

console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
