// The four data files (P6 to P8): one in-memory owner and one write queue per file.
import { access, constants, copyFile, mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  type DeviceConfig,
  type DeviceHistory,
  type DeviceJournal,
  emptyDeviceConfig,
  emptyDeviceHistory,
  emptyDeviceJournal,
  isDeviceConfig,
  isDeviceHistory,
  isDeviceJournal,
} from './devices-types.ts';
import {
  emptyReminderConfig,
  emptyReminderJournal,
  emptyReminderSecrets,
  isReminderConfig,
  isReminderJournal,
  isReminderSecrets,
  type ReminderConfig,
  type ReminderJournal,
  type ReminderSecrets,
} from './reminders-types.ts';
import { isNullableString, isRecord } from './validate.ts';

export type Config = { version: 1 } & DeviceConfig & ReminderConfig;
export type History = { version: 1 } & DeviceHistory;
export type Journal = { version: 1; resetAt: string | null } & DeviceJournal & ReminderJournal;

export class Store<T> {
  readonly file: string;
  #value: T;
  #isShape: (value: unknown) => boolean;
  #mode: number;
  #unsaved = false;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(file: string, value: T, isShape: (value: unknown) => boolean, mode: number) {
    this.file = file;
    this.#value = value;
    this.#isShape = isShape;
    this.#mode = mode;
  }

  /** The current value. Change it only through update() or change(). */
  get value(): T {
    return this.#value;
  }

  /** Resolves once the change is on disk; memory changes only then. */
  update(change: (draft: T) => void): Promise<void> {
    return this.#enqueue(async () => {
      const draft = structuredClone(this.#value);
      change(draft);
      await this.#write(draft, () => {
        this.#value = draft;
      });
    });
  }

  /**
   * For data that may lose a few minutes (history): memory now, disk at the next flush().
   * Use either this or update() on one file, never both.
   */
  change(change: (value: T) => void): void {
    change(this.#value);
    this.#unsaved = true;
  }

  flush(): Promise<void> {
    return this.#enqueue(async () => {
      if (!this.#unsaved) return;
      this.#unsaved = false;
      try {
        await this.#write(this.#value);
      } catch (error) {
        this.#unsaved = true;
        throw error;
      }
    });
  }

  /** Resolves when every queued write has finished, well or badly. */
  idle(): Promise<unknown> {
    return this.#queue;
  }

  #enqueue(task: () => Promise<void>): Promise<void> {
    const result = this.#queue.then(task);
    // A failed write must not block the ones after it.
    this.#queue = result.catch(() => {});
    return result;
  }

  async #write(value: T, onReplaced?: () => void): Promise<void> {
    const text = `${JSON.stringify(value, null, 2)}\n`;
    // Never write what the next start would set aside as damaged.
    if (!this.#isShape(JSON.parse(text))) {
      throw new Error(`Refusing to write ${this.file}: the new value has the wrong shape`);
    }
    const temp = `${this.file}.tmp`;
    try {
      await rm(temp, { force: true });
      // Created with its final mode, so secrets are never readable by others.
      const handle = await open(temp, 'wx', this.#mode);
      try {
        await handle.writeFile(text);
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(temp, this.file);
    } catch (error) {
      await rm(temp, { force: true }).catch(() => {});
      throw error;
    }
    // The file now holds the new value, whatever the folder sync below does.
    onReplaced?.();
    const folder = await open(path.dirname(this.file), 'r');
    try {
      await folder.sync();
    } finally {
      await folder.close();
    }
  }
}

export type Data = {
  config: Store<Config>;
  history: Store<History>;
  journal: Store<Journal>;
  secrets: Store<ReminderSecrets>;
  /** Notices for the interface, such as a damaged file that was set aside. */
  banners: string[];
};

export let data: Data;

const isVersioned = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && value.version === 1;

const isConfig = (value: unknown) =>
  isVersioned(value) && isDeviceConfig(value) && isReminderConfig(value);
const isHistory = (value: unknown) => isVersioned(value) && isDeviceHistory(value);
const isJournal = (value: unknown) =>
  isVersioned(value) &&
  isNullableString(value.resetAt) &&
  isDeviceJournal(value) &&
  isReminderJournal(value);
const isSecrets = (value: unknown) => isRecord(value) && isReminderSecrets(value);

/**
 * Reads one file. A missing file is normal. A damaged one is kept aside and reported.
 * Any other read error stops the start, so data is never mistaken for empty.
 */
async function load<T>(
  folder: string,
  name: string,
  isShape: (value: unknown) => boolean,
  empty: T,
  banners: string[],
  mode = 0o666,
): Promise<{ store: Store<T>; damaged: boolean }> {
  const file = path.join(folder, name);
  const opened = (value: T, damaged = false) => ({
    store: new Store(file, value, isShape, mode),
    damaged,
  });

  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return opened(empty);
    throw new Error(`cannot read ${file}: ${(error as Error).message}`);
  }

  try {
    const value: unknown = JSON.parse(text);
    if (isShape(value)) return opened(value as T);
  } catch {
    // Not JSON: handled below like any other damaged file.
  }
  const aside = `${file}.corrupt-${(await stat(file)).mtime.toISOString().replaceAll(':', '-')}`;
  // Copied, not renamed: the name stays until a new file replaces it, so a start that fails
  // half-way finds the damage again and repeats the journal reset (P8). Not linked: Linux
  // refuses that for another user's file, and an edit in place would change the kept copy too.
  // Named after the file's last write, so a later start replaces this copy, not adds one.
  await rm(aside, { force: true });
  await copyFile(file, aside);
  console.warn(`${name} was damaged; kept as ${aside}`);
  banners.push(`${name} was damaged and set aside. Started without it.`);
  return opened(empty, true);
}

export async function openData(folder: string): Promise<void> {
  await mkdir(folder, { recursive: true });
  try {
    await access(folder, constants.R_OK | constants.W_OK | constants.X_OK);
  } catch {
    throw new Error(`the data folder ${folder} must be readable and writable by this user`);
  }

  const banners: string[] = [];
  const config = await load<Config>(
    folder,
    'config.json',
    isConfig,
    { version: 1, ...emptyDeviceConfig(), ...emptyReminderConfig() },
    banners,
  );
  const history = await load<History>(
    folder,
    'history.json',
    isHistory,
    { version: 1, ...emptyDeviceHistory() },
    banners,
  );
  const journal = await load<Journal>(
    folder,
    'journal.json',
    isJournal,
    { version: 1, resetAt: null, ...emptyDeviceJournal(), ...emptyReminderJournal() },
    banners,
  );
  const secrets = await load<ReminderSecrets>(
    folder,
    'secrets.json',
    isSecrets,
    emptyReminderSecrets(),
    banners,
    0o600,
  );

  if (journal.damaged) {
    // Written at once: after a restart, nothing due before this moment may run (P8).
    await journal.store.update((draft) => {
      draft.resetAt = new Date().toISOString();
    });
  }

  data = {
    config: config.store,
    history: history.store,
    journal: journal.store,
    secrets: secrets.store,
    banners,
  };
}
