// Primitive checks shared by both features.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const isString = (value: unknown): value is string => typeof value === 'string';

export const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

export const isOneOf = <T extends string>(value: unknown, options: readonly T[]): value is T =>
  options.includes(value as T);

export const isArrayOf = <T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] =>
  Array.isArray(value) && value.every(isItem);

export const isRecordOf = <T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is Record<string, T> => isRecord(value) && Object.values(value).every(isItem);

/** "HH:MM" on a 24-hour clock. */
export const isTime = (value: unknown): value is string =>
  isString(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** A real calendar date "YYYY-MM-DD" in this century. */
export const isDate = (value: unknown): value is string =>
  isString(value) &&
  /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
  // "2026-02-30" rolls over or is refused, so it does not come back the same.
  new Date(`${value}T00:00:00Z`).toJSON()?.startsWith(value) === true;

/** Distinct weekdays, 1 (Monday) to 7. */
export const isWeekdays = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.every((day) => Number.isInteger(day) && day >= 1 && day <= 7) &&
  new Set(value).size === value.length;

type IdPrefix = 'd' | 's' | 'r';

/** A new random id that passes isId(). */
export const newId = (prefix: IdPrefix): string =>
  `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;

/** A prefixed id such as "d_x1" (device), "s_a" (system) or "r_p1" (reminder). */
export const isId = (value: unknown, prefix: IdPrefix): value is string =>
  isString(value) && new RegExp(`^${prefix}_[A-Za-z0-9]{1,32}$`).test(value);
