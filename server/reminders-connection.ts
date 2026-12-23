// The connection to Notion: the key (P23), who is notified, and the words for what Notion refuses.
import { HttpError, type Route } from './http.ts';
import type { Job } from './jobs.ts';
import {
  listPeople,
  NotionError,
  type NotionFault,
  parsePageRef,
  type Person,
  readPage,
  readWorkspaceName,
} from './notion.ts';
import { NOT_A_PAGE } from './reminders-input.ts';
import type { NotionView } from './reminders-types.ts';
import { data } from './store.ts';
import { isRecord, isString } from './validate.ts';

const PEOPLE_RETRY_MS = 5 * 60_000;
// Anything else would fail as a header, in an error that quotes the value.
const KEY = /^[\x21-\x7e]{1,200}$/;

const MESSAGES: Record<NotionFault, string> = {
  key: 'Notion refused the key. Copy it again from the Notion integration settings.',
  forbidden:
    'The integration is not allowed to do this. In its Notion settings, allow it to read, insert and update content and to read user information.',
  not_shared:
    'Page not shared with the integration. In Notion, open the page, choose •••\u00a0›\u00a0Connections and add the integration.',
  archived: 'The page is in the Notion trash. Restore it or choose another page.',
  busy: 'Notion is limiting requests. Try again in a minute.',
  conflict: 'Notion was changing the page at the same moment. Check the page, then send it again.',
  refused: 'Notion refused the request. The link must be of a page, not a database.',
  unreachable: "Notion could not be reached. Check the server's internet.",
  unconfirmed: 'Notion did not answer. Try again.',
};

export const explain = (fault: NotionFault): string => MESSAGES[fault];

// Looking a page up, Notion answers a wrong link as it answers a page not shared. Short, so it
// fits the two lines the form keeps for it.
const NOT_FOUND =
  'Page not shared, or a wrong link. In Notion: •••\u00a0›\u00a0Connections.';

/** Turns Notion's refusal into the answer for the browser. */
export const fromNotion = <T>(request: Promise<T>): Promise<T> =>
  request.catch((error: unknown) => {
    if (!(error instanceof NotionError)) throw error;
    const theirs = ['key', 'forbidden', 'not_shared', 'archived', 'refused'].includes(error.fault);
    const message = error.fault === 'not_shared' ? NOT_FOUND : explain(error.fault);
    throw new HttpError(theirs ? 400 : 502, error.fault, message);
  });

/** The people of the workspace, as last listed. Empty until the first listing after a start. */
let people: Person[] = [];

export const storedKey = (): string | null => data.secrets.value.notionKey;

/** The page's id, or a refusal that names the field. */
export function pageIdOf(ref: string): string {
  const pageId = parsePageRef(ref);
  if (!pageId) throw new HttpError(400, 'page', NOT_A_PAGE);
  return pageId;
}

export function requireKey(): string {
  const key = storedKey();
  if (!key) {
    throw new HttpError(409, 'not_connected', 'Not connected to Notion. Add the integration key first.');
  }
  return key;
}

export function notionView(): NotionView {
  if (!storedKey()) {
    return { connected: false, workspaceName: '', notifyUserId: '', notifyUserName: '', people: [] };
  }
  return { connected: true, ...data.config.value.notion, people };
}

const chooseNotified = (workspaceName: string, person: Person | undefined) =>
  data.config.update((draft) => {
    draft.notion = {
      workspaceName,
      notifyUserId: person?.id ?? '',
      notifyUserName: person?.name ?? '',
    };
  });

function cleanKey(value: unknown): string {
  const key = isString(value) ? value.trim() : '';
  if (!KEY.test(key)) {
    throw new HttpError(400, 'key', 'Paste the integration key: one line with no spaces.');
  }
  return key;
}

/** Saves a key once Notion accepts it, and the person to notify. */
async function connect(body: unknown): Promise<NotionView> {
  const input = isRecord(body) ? body : {};
  const key = input.key === undefined ? requireKey() : cleanKey(input.key);
  const workspaceName = await fromNotion(readWorkspaceName(key));
  const found = await fromNotion(listPeople(key));
  if (found.length === 0) {
    throw new HttpError(
      400,
      'forbidden',
      'The integration sees nobody in the workspace. In its Notion settings, allow it to read user information.',
    );
  }

  const wanted = input.notifyUserId ?? data.config.value.notion.notifyUserId;
  const chosen = found.length === 1 ? found[0] : found.find((person) => person.id === wanted);
  if (input.notifyUserId !== undefined && chosen?.id !== input.notifyUserId) {
    throw new HttpError(400, 'notifyUserId', 'Choose who to notify from the list.');
  }

  if (input.key !== undefined) {
    await data.secrets.update((draft) => {
      draft.notionKey = key;
    });
  } else if (storedKey() !== key) {
    // Forgotten or changed while Notion answered: nothing to save the choice for.
    throw new HttpError(409, 'not_connected', 'The connection changed meanwhile. Try again.');
  }
  await chooseNotified(workspaceName, chosen);
  people = found;
  return notionView();
}

let peopleRetryAt = 0;

/** After a start, lists the people again so the person to notify can be changed. */
export const peopleJob: Job = {
  name: 'notion-people',
  run: async () => {
    const key = storedKey();
    if (!key || people.length > 0 || Date.now() < peopleRetryAt) return;
    peopleRetryAt = Date.now() + PEOPLE_RETRY_MS;
    const found = await listPeople(key);
    if (storedKey() !== key) return;
    people = found;
    const { workspaceName, notifyUserId } = data.config.value.notion;
    if (!notifyUserId && found.length === 1) await chooseNotified(workspaceName, found[0]);
  },
};

export const routes: Route[] = [
  { method: 'PUT', path: '/api/notion', handle: ({ body }) => connect(body) },
  {
    method: 'DELETE',
    path: '/api/notion',
    handle: async () => {
      await data.secrets.update((draft) => {
        draft.notionKey = null;
      });
      people = [];
      peopleRetryAt = 0;
      return notionView();
    },
  },
  {
    method: 'GET',
    path: '/api/notion/page',
    handle: ({ query }) => {
      const pageId = pageIdOf(query.get('ref') ?? '');
      return fromNotion(readPage(requireKey(), pageId));
    },
  },
];
