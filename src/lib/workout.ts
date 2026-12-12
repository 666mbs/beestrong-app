export type Section = 'warmup' | 'main' | 'cooldown';

const SECTION_ORDER: Section[] = ['warmup', 'main', 'cooldown'];
const SECTION_TITLE: Record<Section, string> = {
  warmup: 'Warm-up',
  main: 'Workout',
  cooldown: 'Cool-down',
};

export type Groupable = { section: Section; block_label: string | null; position: number };
export type ItemGroup<T> = { key: string; title: string; section: Section; items: T[] };

/** Orders items warm-up → main blocks (e.g. Circuit 1, Circuit 2) → cool-down. */
export function groupWorkoutItems<T extends Groupable>(items: T[]): ItemGroup<T>[] {
  const groups: ItemGroup<T>[] = [];
  for (const section of SECTION_ORDER) {
    const inSection = items
      .filter((i) => i.section === section)
      .sort((a, b) => a.position - b.position);
    const byLabel = new Map<string, T[]>();
    for (const item of inSection) {
      const label = item.block_label?.trim() || SECTION_TITLE[section];
      byLabel.set(label, [...(byLabel.get(label) ?? []), item]);
    }
    const labels = [...byLabel.keys()].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );
    for (const label of labels) {
      groups.push({ key: `${section}:${label}`, title: label, section, items: byLabel.get(label)! });
    }
  }
  return groups;
}

export function describePrescription(item: {
  sets: number | null;
  reps: string | null;
  load: string | null;
  rest: string | null;
}): string {
  const parts: string[] = [];
  if (item.sets && item.reps) parts.push(`${item.sets} × ${item.reps}`);
  else if (item.sets) parts.push(`${item.sets} sets`);
  else if (item.reps) parts.push(item.reps);
  if (item.load) parts.push(item.load);
  if (item.rest) parts.push(`rest ${item.rest}`);
  return parts.join(' · ');
}
