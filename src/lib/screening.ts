// Pre-exercise health screening, modeled on the general PAR-Q style questions.
// Have your attorney/insurer confirm the exact wording before launch.
export const SCREENING_QUESTIONS = [
  {
    id: 'heart_condition',
    text: 'Has a doctor ever said you have a heart condition or high blood pressure?',
  },
  {
    id: 'chest_pain',
    text: 'Do you feel pain in your chest at rest, during daily activities, or when you exercise?',
  },
  {
    id: 'dizziness',
    text: 'Do you lose balance because of dizziness, or have you lost consciousness in the last 12 months?',
  },
  {
    id: 'chronic_condition',
    text: 'Have you been diagnosed with another chronic medical condition (other than heart disease or high blood pressure)?',
  },
  {
    id: 'medication',
    text: 'Are you currently taking prescribed medication for a chronic medical condition?',
  },
  {
    id: 'bone_joint',
    text: 'Do you have a bone, joint, or soft-tissue problem (muscle, ligament, tendon) that could get worse with more physical activity?',
  },
  {
    id: 'supervision',
    text: 'Has a doctor ever said you should only do medically supervised physical activity?',
  },
  {
    id: 'pregnancy',
    text: 'Are you pregnant or have you given birth in the last 6 months?',
  },
] as const;

export type ScreeningAnswers = Record<string, boolean | undefined>;

/** True if any answered question is "yes" — the client should get medical clearance first. */
export function screeningFlagged(answers: ScreeningAnswers): boolean {
  return SCREENING_QUESTIONS.some((q) => answers[q.id] === true);
}

export function screeningComplete(answers: ScreeningAnswers): boolean {
  return SCREENING_QUESTIONS.every((q) => typeof answers[q.id] === 'boolean');
}
