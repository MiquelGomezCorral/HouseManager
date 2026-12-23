const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Days of the week, 1 (Monday) to 7, in words: "Mon to Fri", "Mon and Thu", "Every day". */
export function weekdayWords(days: number[]): string {
  const sorted = days.toSorted((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  const names = sorted.map((day) => DAYS[day - 1]);
  const inARow = sorted.every((day, index) => day === (sorted[0] ?? 0) + index);
  if (sorted.length >= 3 && inARow) return `${names[0]} to ${names.at(-1)}`;
  return names.join(names.length === 2 ? ' and ' : ', ');
}
