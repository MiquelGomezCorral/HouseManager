// The Notion page of a reminder: a pasted link or ID, looked up so its title can be checked.
import { useEffect, useState } from 'react';
import { type Page, parsePageRef } from '../../../server/notion.ts';
import { cx } from '../../ui/cx.ts';
import { TextField } from '../../ui/Field.tsx';

const WAIT_MS = 400;

type Lookup = { pageId: string; page?: Page; error?: string };

/** Asks the server about the page once the value holds an ID and typing has paused. */
function useLookup(pageId: string | null, unreachable: boolean): Lookup | undefined {
  const [lookup, setLookup] = useState<Lookup>();
  useEffect(() => {
    if (!pageId) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/notion/page?ref=${pageId}`, { signal: abort.signal });
        const answer = await response.json();
        setLookup(response.ok ? { pageId, page: answer } : { pageId, error: answer.error.message });
      } catch {
        if (abort.signal.aborted) return;
        // A page already found stays.
        setLookup((before) =>
          before?.pageId === pageId && before.page
            ? before
            : { pageId, error: 'The server cannot be reached.' },
        );
      }
    }, WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
    // "unreachable" too: when the server answers again, the page is looked up again.
  }, [pageId, unreachable]);
  // An answer about another page says nothing about this one.
  return lookup?.pageId === pageId ? lookup : undefined;
}

export function PageField(props: {
  value: string;
  onChange: (value: string) => void;
  connected: boolean;
  /** The saved page, named without asking Notion. */
  saved?: { pageId: string; title: string };
  /** Why saving refused the page. */
  error?: string;
  unreachable: boolean;
}) {
  const [left, setLeft] = useState(false);
  const pageId = parsePageRef(props.value);
  const lookup = useLookup(props.connected ? pageId : null, props.unreachable);
  const isSaved = Boolean(pageId) && pageId === props.saved?.pageId;

  let hint = 'The page title shows here.';
  if (lookup?.page) {
    const { title, parentName } = lookup.page;
    hint = parentName ? `${title}, in ${parentName}` : title;
  } else if (isSaved) {
    hint = props.saved!.title;
  } else if (pageId) {
    hint = props.connected ? 'Looking up the page…' : 'Connect to Notion to use this page.';
  }

  const wrong = left && props.value.trim() !== '' && !pageId;
  const problem = lookup?.error ?? (wrong ? 'That is not a Notion page link or ID.' : undefined);
  return (
    <div className="min-w-0">
      <TextField
        label="Notion page"
        required
        placeholder="Paste a link or ID…"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint={hint}
        error={props.error ?? problem}
        // Two lines from the start, and a long title no more, so what is found moves nothing.
        noteClassName={cx('min-h-[2lh]', !(props.error ?? problem) && 'line-clamp-2 wrap-break-word')}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        onBlur={() => setLeft(true)}
      />
      {/* What a paste finds is announced; a refused save moves the focus here instead. */}
      <span role="status" className="sr-only">
        {problem ?? (lookup?.page ? `Page found: ${hint}` : '')}
      </span>
    </div>
  );
}
