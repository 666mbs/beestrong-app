import { isAdult } from '../age';
import { SCREENING_QUESTIONS, screeningFlagged } from '../screening';
import { groupWorkoutItems } from '../workout';
import { weekStart, formatShortDate } from '../dates';

describe('isAdult (neutral age gate)', () => {
  const today = new Date(2026, 11, 10); // Dec 10, 2026

  it('accepts someone who turned 18 before today', () => {
    expect(isAdult({ year: 2008, month: 12, day: 9 }, today)).toBe(true);
  });
  it('accepts someone turning 18 today', () => {
    expect(isAdult({ year: 2008, month: 12, day: 10 }, today)).toBe(true);
  });
  it('rejects someone turning 18 tomorrow', () => {
    expect(isAdult({ year: 2008, month: 12, day: 11 }, today)).toBe(false);
  });
  it('rejects impossible dates', () => {
    expect(isAdult({ year: 2000, month: 2, day: 31 }, today)).toBe(false);
    expect(isAdult({ year: 1890, month: 1, day: 1 }, today)).toBe(false);
  });
});

describe('screeningFlagged', () => {
  it('is false when every answer is no', () => {
    const answers = Object.fromEntries(SCREENING_QUESTIONS.map((q) => [q.id, false]));
    expect(screeningFlagged(answers)).toBe(false);
  });
  it('is true when any answer is yes', () => {
    const answers = Object.fromEntries(SCREENING_QUESTIONS.map((q) => [q.id, false]));
    answers[SCREENING_QUESTIONS[2].id] = true;
    expect(screeningFlagged(answers)).toBe(true);
  });
  it('treats unanswered questions as incomplete, not flagged', () => {
    expect(screeningFlagged({})).toBe(false);
  });
});

describe('groupWorkoutItems', () => {
  it('orders warmup, main, cooldown and groups blocks by label', () => {
    const items = [
      { id: 'c', section: 'cooldown' as const, block_label: null, position: 0 },
      { id: 'm2', section: 'main' as const, block_label: 'Circuit 2', position: 2 },
      { id: 'w', section: 'warmup' as const, block_label: null, position: 0 },
      { id: 'm1', section: 'main' as const, block_label: 'Circuit 1', position: 1 },
      { id: 'm1b', section: 'main' as const, block_label: 'Circuit 1', position: 0 },
    ];
    const groups = groupWorkoutItems(items);
    expect(groups.map((g) => g.title)).toEqual(['Warm-up', 'Circuit 1', 'Circuit 2', 'Cool-down']);
    expect(groups[1].items.map((i) => i.id)).toEqual(['m1b', 'm1']);
  });
  it('labels unlabelled main work as "Workout"', () => {
    const groups = groupWorkoutItems([{ id: 'a', section: 'main' as const, block_label: null, position: 0 }]);
    expect(groups[0].title).toBe('Workout');
  });
});

describe('dates', () => {
  it('weekStart returns the Monday of the week as YYYY-MM-DD', () => {
    expect(weekStart(new Date(2026, 11, 10))).toBe('2026-12-07'); // Thursday
    expect(weekStart(new Date(2026, 11, 7))).toBe('2026-12-07'); // Monday
    expect(weekStart(new Date(2026, 11, 13))).toBe('2026-12-07'); // Sunday
  });
  it('formatShortDate renders a calendar date without timezone drift', () => {
    expect(formatShortDate('2026-12-07')).toBe('Mon, Dec 7');
  });
});
