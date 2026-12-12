import type { Section } from './workout';

export type Role = 'coach' | 'client';

export type Profile = {
  id: string;
  role: Role;
  full_name: string | null;
  is_adult: boolean;
  goals: string | null;
  equipment: string | null;
  training_days_per_week: number | null;
  screening: Record<string, boolean> | null;
  screening_flagged: boolean;
  accepted_terms_version: string | null;
  accepted_terms_at: string | null;
  onboarded_at: string | null;
  push_token: string | null;
  created_at: string;
};

export type Exercise = {
  id: string;
  coach_id: string;
  name: string;
  cues: string | null;
  purpose: string | null;
  equipment: string | null;
  video_path: string | null;
  created_at: string;
};

export type Workout = {
  id: string;
  coach_id: string;
  client_id: string;
  title: string;
  coach_notes: string | null;
  scheduled_for: string;
  created_at: string;
};

export type WorkoutItem = {
  id: string;
  workout_id: string;
  exercise_id: string;
  section: Section;
  block_label: string | null;
  position: number;
  sets: number | null;
  reps: string | null;
  load: string | null;
  rest: string | null;
  notes: string | null;
};

export type WorkoutItemWithExercise = WorkoutItem & { exercise: Exercise };

export type WorkoutLog = {
  id: string;
  workout_id: string;
  client_id: string;
  completed_at: string;
  effort: number | null;
  had_pain: boolean;
  pain_notes: string | null;
  notes: string | null;
  coach_reply: string | null;
  replied_at: string | null;
};

export type ItemLog = {
  id: string;
  log_id: string;
  item_id: string;
  sets_done: number | null;
  reps_done: string | null;
  load_used: string | null;
};

export type Checkin = {
  id: string;
  client_id: string;
  week_start: string;
  energy: number | null;
  sleep: number | null;
  stress: number | null;
  soreness: number | null;
  workouts_completed: number | null;
  had_pain: boolean;
  pain_notes: string | null;
  wins: string | null;
  struggles: string | null;
  question: string | null;
  coach_reply: string | null;
  replied_at: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  client_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};
