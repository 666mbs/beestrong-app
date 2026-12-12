export type BirthDate = { year: number; month: number; day: number }; // month is 1-12

export const MINIMUM_AGE = 18;

/** Neutral age gate: true only for a valid date at least MINIMUM_AGE years before `today`. */
export function isAdult(birth: BirthDate, today: Date = new Date()): boolean {
  const { year, month, day } = birth;
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return false; // e.g. Feb 31
  if (date > today) return false;

  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age >= MINIMUM_AGE;
}
