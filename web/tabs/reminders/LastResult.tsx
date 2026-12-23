// What the last send of a saved reminder did, and the request of "Send now".
import { ArrowSquareOutIcon } from '@phosphor-icons/react/ArrowSquareOut';
import { useState } from 'react';
import type { ReminderView } from '@/server/reminders-types.ts';
import { type RequestError, send, useBackOnline } from '@/web/functions/api.ts';
import { cx } from '@/web/functions/cx.ts';
import { opensPage, ResultMark, RESULTS, resultOf } from './ReminderRow.tsx';
import { whenWords } from './words.ts';

/** "Send now" of a saved reminder: whether a send is under way, and why the last try was refused. */
export function useSendNow(reminder: ReminderView | undefined, unreachable: boolean) {
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<RequestError>();
  useBackOnline(unreachable, setRefusal);

  async function sendNow() {
    setSending(true);
    try {
      await send('POST', `/api/reminders/${reminder!.id}/send`);
      setRefusal(undefined);
    } catch (error) {
      const failure = error as RequestError;
      // Sent by the timer at this moment: the mark says so.
      setRefusal(failure.code === 'sending' ? undefined : failure);
    }
    setSending(false);
  }

  return { running: sending || reminder?.last?.status === 'attempting', refusal, send: sendNow };
}

export function LastResult(props: {
  reminder: ReminderView;
  now: Date;
  running: boolean;
  refusal?: RequestError;
  /** Why "Send now" cannot be used now; said here on a phone, where the menu has no room. */
  blocked?: string;
}) {
  const { running, refusal } = props;
  const { pageUrl } = props.reminder;
  // A run under way has no words yet: the last finished one keeps its place, unseen.
  const [done, setDone] = useState(props.reminder);
  const attempting = props.reminder.last?.status === 'attempting';
  if (!attempting && done !== props.reminder) setDone(props.reminder);
  const { last, willRetry } = running ? done : props.reminder;
  const old = running && 'invisible';

  let error = last?.error;
  if (willRetry) {
    const why = last?.code === 'busy' ? 'Notion is limiting requests.' : last?.error;
    error = `${why} It will be tried again.`;
  } else if (last?.code === 'not_shared') {
    // The page field above already says how to share the page.
    error = 'Notion could not open the page.';
  }

  return (
    <>
      <div role="status" className="min-w-0 tabular-nums">
        <ResultMark status={running ? 'sending' : resultOf(last)} />
        <p className={cx('min-h-[1lh] text-meta text-muted', old)}>{last && whenWords(last.at, props.now)}</p>
      </div>
      {last && error && (
        <p className={cx('mt-1.5 text-meta wrap-break-word', RESULTS[resultOf(last)].color, old)}>
          {error}{' '}
          {opensPage(last) && (
            <a
              href={pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-strong underline max-sm:py-3.5"
            >
              Open page in Notion
              <ArrowSquareOutIcon aria-hidden className="ms-1 inline size-3" />
            </a>
          )}
        </p>
      )}
      {refusal && refusal.message !== last?.error && (
        <p role="alert" className={cx('mt-1.5 text-meta text-down-text', old)}>
          {refusal.message}
        </p>
      )}
      <p className="text-meta text-muted not-empty:mt-1.5 sm:hidden">{props.blocked}</p>
    </>
  );
}
