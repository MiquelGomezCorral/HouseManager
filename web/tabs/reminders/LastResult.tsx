// What the last send of a saved reminder did, and "Send now".
import { ArrowSquareOutIcon } from '@phosphor-icons/react/ArrowSquareOut';
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/PaperPlaneTilt';
import { useId, useState } from 'react';
import type { ReminderView } from '../../../server/reminders-types.ts';
import { send } from '../../api.ts';
import { Button } from '../../ui/Button.tsx';
import { cx } from '../../ui/cx.ts';
import { opensPage, ResultMark, RESULTS, resultOf } from './ReminderRow.tsx';
import { whenWords } from './words.ts';

export function LastResult(props: {
  reminder: ReminderView;
  now: Date;
  /** Why "Send now" cannot be used now. */
  blocked?: string;
}) {
  const reasonId = useId();
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const { last, pageUrl, id, willRetry } = props.reminder;
  // What the last send left stays in its place, unseen, while the next one runs.
  const old = sending && 'invisible';

  async function sendNow() {
    setSending(true);
    try {
      await send('POST', `/api/reminders/${id}/send`);
      setRefusal(undefined);
    } catch (error) {
      setRefusal((error as Error).message);
    }
    setSending(false);
  }

  let error = last?.error;
  if (willRetry) error = 'It did not reach Notion. It will be tried again.';
  // The page field above already says how to share the page.
  else if (last?.code === 'not_shared') error = 'Notion could not open the page.';

  return (
    <section aria-label="Last result" className="mt-3 rounded-control border border-border bg-inset p-2.5">
      <div className="flex items-center justify-between gap-3">
        <div role="status" className="min-w-0 tabular-nums">
          <ResultMark status={sending ? 'sending' : resultOf(last)} />
          <p className={cx('min-h-[1lh] text-meta text-muted', old)}>
            {last && whenWords(last.at, props.now)}
          </p>
        </div>
        <Button
          variant="quiet"
          icon={<PaperPlaneTiltIcon />}
          busy={sending}
          disabled={Boolean(props.blocked)}
          aria-describedby={props.blocked ? reasonId : undefined}
          onClick={sendNow}
        >
          Send now
        </Button>
      </div>
      {last && error && (
        <p className={cx('mt-1.5 text-meta wrap-break-word', RESULTS[resultOf(last)].color, old)}>
          {error}{' '}
          {opensPage(last) && (
            <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="font-strong underline">
              Open page in Notion
              <ArrowSquareOutIcon aria-hidden className="ms-1 inline size-3" />
            </a>
          )}
        </p>
      )}
      {refusal && refusal !== last?.error && (
        <p role="alert" className={cx('mt-1.5 text-meta text-down-text', old)}>
          {refusal}
        </p>
      )}
      {/* Its line is there from the start, so the reason moves nothing when it comes. */}
      <p id={reasonId} className="mt-1.5 min-h-[1lh] text-meta text-muted">
        {props.blocked}
      </p>
    </section>
  );
}
