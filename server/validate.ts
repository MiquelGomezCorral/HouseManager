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

export const isRecordOf = <T>(value: unknown, isItem: (item: unknown) => item is T): value is Record<string, T> =>
  isRecord(value) && Object.values(value).every(isItem);

/** "HH:MM" on a 24-hour clock. */
export const isTime = (value: unknown): value is string =>
  isString(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** A real calendar date "YYYY-MM-DD" in this century. */
export const isDate = (value: unknown): value is string =>
  isString(value) &&
  /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
  // "2026-02-30" rolls over or is refused, so it does not come back the same.
  new Date(`${value}T00:00:00Z`).toJSON()?.startsWith(value) === true;

const areDays = (value: unknown, max: number): value is number[] =>
  Array.isArray(value) &&
  value.every((day) => Number.isInteger(day) && day >= 1 && day <= max) &&
  new Set(value).size === value.length;

/** Distinct weekdays, 1 (Monday) to 7. */
export const isWeekdays = (value: unknown): value is number[] => areDays(value, 7);

/** At least one day of the month, distinct, 1 to 31. */
export const isMonthDays = (value: unknown): value is number[] => areDays(value, 31) && value.length > 0;

type IdPrefix = 'd' | 's' | 'r';

/** A new random id that passes isId(). */
export const newId = (prefix: IdPrefix): string =>
  `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;

/** A prefixed id such as "d_x1" (device), "s_a" (system) or "r_p1" (reminder). */
export const isId = (value: unknown, prefix: IdPrefix): value is string =>
  isString(value) && new RegExp(`^${prefix}_[A-Za-z0-9]{1,32}$`).test(value);

// The fields of a device (P15): checked on save and again before a value is used.

/** A host name or an IP address that is safe to hand to ping or ssh: it never starts with "-". */
export const isHostName = (value: unknown): value is string =>
  isString(value) && /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/.test(value);

const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4 = new RegExp(`^(${OCTET}\\.){3}${OCTET}$`);

export const isIpv4 = (value: unknown): value is string => isString(value) && IPV4.test(value);

/** Six hex pairs with colons. */
export const isMac = (value: unknown): value is string =>
  isString(value) && /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/.test(value);

export const isSshUser = (value: unknown): value is string =>
  isString(value) && /^[A-Za-z_][A-Za-z0-9_.-]{0,31}$/.test(value);

export const isPort = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 65535;

export const isBootEntry = (value: unknown): value is string =>
  isString(value) && /^[A-Za-z0-9._:-]{1,80}$/.test(value);

/** A file name the power-scripts folder may offer (P34): no path, so it stays in the folder. */
export const isScriptName = (value: unknown): value is string =>
  isString(value) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\.(mjs|sh)$/.test(value);
