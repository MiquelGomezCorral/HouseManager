// The HTTP side: request rules (P24), the API router and the built interface's files.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { isIPv4, isIPv6 } from 'node:net';
import { hostname } from 'node:os';
import path from 'node:path';

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type Route = {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** A segment such as ":id" becomes a param. */
  path: string;
  /** The returned value is sent as JSON. Throw HttpError to refuse. */
  handle: (request: {
    params: Record<string, string>;
    query: URLSearchParams;
    body: unknown;
  }) => unknown;
};

const BODY_LIMIT = 64 * 1024;

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const notFound = () => new HttpError(404, 'not_found', 'Not found.');

function isAllowedHost(header: string | undefined, names: Set<string>): boolean {
  const name = /^(\[[0-9a-f:.]+\]|[a-z0-9._-]+)(:\d{1,5})?$/i.exec(header ?? '')?.[1];
  if (!name) return false;
  if (name.startsWith('[')) return isIPv6(name.slice(1, -1));
  return isIPv4(name) || names.has(name.toLowerCase());
}

function isSameOrigin(origin: string, host: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return url.host === new URL(`${url.protocol}//${host}`).host;
  } catch {
    return false; // includes "Origin: null"
  }
}

/** Applies the rules for a changing request, then reads its body. */
function readChange(request: IncomingMessage): Promise<string> {
  const { origin, host = '' } = request.headers;
  if (origin !== undefined && !isSameOrigin(origin, host)) {
    throw new HttpError(403, 'forbidden', 'This request came from another site.');
  }
  const type = request.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') {
    throw new HttpError(400, 'bad_content_type', 'Send the request as application/json.');
  }

  return new Promise((resolve, reject) => {
    const refuse = () =>
      reject(new HttpError(413, 'too_large', 'The request body is over 64 KB.'));
    const chunks: Buffer[] = [];
    let size = 0;
    // Too much data is still drained and dropped, so the client can read the answer.
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= BODY_LIMIT) chunks.push(chunk);
      else refuse();
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    // The client gave up: nothing to log, and nobody left to answer.
    request.on('error', () => reject(new HttpError(400, 'aborted', 'The request was cut off.')));
    if (Number(request.headers['content-length']) > BODY_LIMIT) refuse();
  });
}

function parseJson(text: string): unknown {
  if (text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'bad_json', 'The body is not valid JSON.');
  }
}

function findRoute(routes: Route[], method: string, pathname: string) {
  const parts = pathname.split('/');
  for (const route of routes) {
    const wanted = route.path.split('/');
    if (route.method !== method || wanted.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const matches = wanted.every((segment, index) => {
      const part = parts[index] ?? '';
      if (!segment.startsWith(':')) return segment === part;
      params[segment.slice(1)] = part;
      return part !== '';
    });
    if (matches) return { route, params };
  }
  return undefined;
}

function send(response: ServerResponse, status: number, type: string, body: string | Buffer, cache: string) {
  response.writeHead(status, {
    'content-type': type,
    'content-length': Buffer.byteLength(body),
    'cache-control': cache,
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
  });
  response.end(body);
}

const sendJson = (response: ServerResponse, status: number, value: unknown) =>
  send(response, status, 'application/json; charset=utf-8', JSON.stringify(value ?? null), 'no-store');

async function sendFile(response: ServerResponse, root: string, pathname: string) {
  let file: string;
  let content: Buffer;
  try {
    // join() resolves "..", so a path that leaves the folder is caught by the prefix check.
    file = path.join(root, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(root + path.sep)) throw notFound();
    content = await readFile(file);
  } catch {
    throw notFound();
  }
  const type = CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream';
  // Built asset names carry a hash, so only they may be cached for good.
  const cache = pathname.startsWith('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';
  send(response, 200, type, content, cache);
}

export function createApp(options: {
  routes: Route[];
  webRoot: string;
  allowedHosts: string[];
}): Server {
  const names = new Set(['localhost', hostname().toLowerCase(), ...options.allowedHosts]);

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (!isAllowedHost(request.headers.host, names)) {
      throw new HttpError(403, 'forbidden', 'This host name is not allowed.');
    }
    const method = request.method === 'HEAD' ? 'GET' : (request.method ?? 'GET');
    const raw = method === 'GET' ? '' : await readChange(request);
    // Prefixing keeps a path that starts with "//" from being read as a host.
    const url = new URL(`http://localhost${request.url?.startsWith('/') ? request.url : '/'}`);

    const found = findRoute(options.routes, method, url.pathname);
    if (found) {
      const body = parseJson(raw);
      const result = await found.route.handle({
        params: found.params,
        query: url.searchParams,
        body,
      });
      sendJson(response, 200, result);
    } else if (method === 'GET' && !url.pathname.startsWith('/api/')) {
      await sendFile(response, options.webRoot, url.pathname);
    } else {
      throw notFound();
    }
  }

  return createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      if (!(error instanceof HttpError)) console.error(error);
      if (response.headersSent) return response.destroy();
      const known =
        error instanceof HttpError
          ? error
          : new HttpError(500, 'internal', 'Something went wrong on the server.');
      sendJson(response, known.status, {
        error: { code: known.code, message: known.message },
      });
    });
  });
}
