// The only file that talks to Notion. Its errors carry nothing from the request, whose headers
// hold the key, so they are safe to log and to show.
import { isArrayOf, isRecord, isString } from './validate.ts';

const API = 'https://api.notion.com/v1';
const VERSION = '2025-09-03';
// Above Node's own 10 s to connect, so that a hung connect reports that it never connected.
const TIMEOUT_MS = 15_000;

/** The cause of a failed fetch. Attempts on several addresses fail as one, with "errors". */
type Cause = { code?: string; syscall?: string; errors?: Cause[] };
// Failed looking up the name or connecting: nothing was sent, so nothing changed at Notion.
const beforeConnected = ({ code, syscall }: Cause): boolean =>
  syscall === 'getaddrinfo' || syscall === 'connect' || code === 'UND_ERR_CONNECT_TIMEOUT';

export type NotionFault =
  | 'key'
  | 'forbidden'
  | 'not_shared'
  | 'archived'
  | 'busy'
  | 'conflict'
  | 'refused'
  | 'unreachable'
  /** A timeout, a dropped connection or a server error: the change may have been made. */
  | 'unconfirmed';

export class NotionError extends Error {
  fault: NotionFault;

  constructor(fault: NotionFault) {
    super(`Notion: ${fault}`);
    this.fault = fault;
  }
}

export type Person = { id: string; name: string };
export type Page = { pageId: string; title: string; parentName: string | null; url: string };

type Answer = Record<string, unknown>;

async function call(key: string, method: string, path: string, body?: unknown): Promise<Answer> {
  let status: number;
  let answer: unknown;
  try {
    const response = await fetch(API + path, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        'notion-version': VERSION,
        'content-type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    answer = await response.json().catch(() => null);
  } catch (error) {
    const { cause = {} } = error as { cause?: Cause };
    const attempts = cause.errors?.length ? cause.errors : [cause];
    throw new NotionError(attempts.every(beforeConnected) ? 'unreachable' : 'unconfirmed');
  }

  if (status < 300 && isRecord(answer)) return answer;
  if (status < 300 || status >= 500) throw new NotionError('unconfirmed');
  if (status === 401) throw new NotionError('key');
  if (status === 403) throw new NotionError('forbidden');
  if (status === 404) throw new NotionError('not_shared');
  if (status === 409) throw new NotionError('conflict');
  if (status === 429) throw new NotionError('busy');
  // "Can't edit block that is archived": the block or its page is in the trash.
  const archived = isRecord(answer) && /archived/i.test(String(answer.message));
  throw new NotionError(archived ? 'archived' : 'refused');
}

const ID = /(?:^|-)([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** The page id in a pasted link or id, as 32 hex digits. The link is never fetched. */
export function parsePageRef(ref: string): string | null {
  let candidates = [ref.trim()];
  if (ref.includes('/')) {
    try {
      // Not URL.parse: the form runs this in the browser too, and older ones lack it.
      const url = new URL(ref.includes('://') ? ref : `https://${ref.trim()}`);
      // A page opened over a database or another page is named by "p"; the path is the one under it.
      candidates = [url.searchParams.get('p') ?? '', url.pathname.split('/').findLast(Boolean) ?? ''];
    } catch {
      return null;
    }
  }
  const id = candidates.map((candidate) => ID.exec(candidate)?.[1]).find(Boolean);
  return id?.replaceAll('-', '').toLowerCase() ?? null;
}

/** Checks the key and returns the name of its workspace. */
export async function readWorkspaceName(key: string): Promise<string> {
  const me = await call(key, 'GET', '/users/me');
  const name = isRecord(me.bot) ? me.bot.workspace_name : undefined;
  return (isString(name) && name) || (isString(me.name) && me.name) || 'Notion';
}

/** The people of the workspace. Bots are not people. */
export async function listPeople(key: string): Promise<Person[]> {
  const people: Person[] = [];
  let cursor: string | null = null;
  do {
    const after: string = cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : '';
    const answer = await call(key, 'GET', `/users?page_size=100${after}`);
    if (!isArrayOf(answer.results, isRecord)) throw new NotionError('unconfirmed');
    for (const user of answer.results) {
      if (user.type !== 'person' || !isString(user.id)) continue;
      people.push({ id: user.id, name: (isString(user.name) && user.name) || 'Someone without a name' });
    }
    cursor = answer.has_more && isString(answer.next_cursor) ? answer.next_cursor : null;
  } while (cursor);
  return people;
}

const plainText = (parts: unknown): string =>
  Array.isArray(parts)
    ? parts
        .map((part) => (isRecord(part) && isString(part.plain_text) ? part.plain_text : ''))
        .join('')
        .trim()
    : '';

/** A page's name is its property of type "title", whatever the column is called. */
const pageTitle = (page: Answer): string => {
  const properties = isRecord(page.properties) ? Object.values(page.properties) : [];
  const title = properties.filter(isRecord).find((property) => property.type === 'title');
  return plainText(title?.title) || 'Untitled';
};

/** Null when there is no parent with a name, or it cannot be read. */
async function parentName(key: string, parent: unknown): Promise<string | null> {
  if (!isRecord(parent)) return null;
  const id = (field: string) => encodeURIComponent(String(parent[field]));
  try {
    if (parent.type === 'data_source_id') {
      return plainText((await call(key, 'GET', `/data_sources/${id('data_source_id')}`)).title) || null;
    }
    if (parent.type === 'database_id') {
      return plainText((await call(key, 'GET', `/databases/${id('database_id')}`)).title) || null;
    }
    if (parent.type === 'page_id') {
      return pageTitle(await call(key, 'GET', `/pages/${id('page_id')}`));
    }
    return null;
  } catch {
    return null;
  }
}

export async function readPage(key: string, pageId: string): Promise<Page> {
  const page = await call(key, 'GET', `/pages/${pageId}`);
  if (page.in_trash || page.archived) throw new NotionError('archived');
  return {
    pageId,
    title: pageTitle(page),
    parentName: await parentName(key, page.parent),
    url: isString(page.url) ? page.url : `https://www.notion.so/${pageId}`,
  };
}

/** Adds the line that notifies: a mention of the person, then the message. Returns its id. */
export async function appendLine(key: string, pageId: string, userId: string, message: string): Promise<string> {
  const answer = await call(key, 'PATCH', `/blocks/${pageId}/children`, {
    children: [
      {
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [
            { type: 'mention', mention: { type: 'user', user: { id: userId } } },
            { type: 'text', text: { content: ` ${message}` } },
          ],
        },
      },
    ],
  });
  const block = Array.isArray(answer.results) ? answer.results[0] : undefined;
  if (!isRecord(block) || !isString(block.id)) throw new NotionError('unconfirmed');
  return block.id;
}

/** Resolves once the line is gone, also when someone deleted it by hand. */
export async function deleteBlock(key: string, blockId: string): Promise<void> {
  try {
    await call(key, 'DELETE', `/blocks/${encodeURIComponent(blockId)}`);
  } catch (error) {
    if (!(error instanceof NotionError && error.fault === 'archived')) throw error;
  }
}
