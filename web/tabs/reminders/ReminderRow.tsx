// The one reminder row of the tab.
import { ArrowSquareOutIcon } from '@phosphor-icons/react/ArrowSquareOut';
import { PencilSimpleIcon } from '@phosphor-icons/react/PencilSimple';
import type { ReminderRun, ReminderView } from '@/server/reminders-types.ts';
import { Banner } from '@/web/components/Banner.tsx';
import { Button } from '@/web/components/Button.tsx';
import { cx } from '@/web/functions/cx.ts';
import { ListRow } from '@/web/components/List.tsx';
import { StatusDot } from '@/web/components/Status.tsx';
import { Switch } from '@/web/components/Switch.tsx';
import { Tooltip } from '@/web/components/Tooltip.tsx';
import { scheduleWords, shortWhen, whenWords } from './words.ts';

export const RESULTS = {
  sent: { word: 'Sent', color: undefined },
  failed: { word: 'Failed', color: 'text-down-text' },
  unsent: { word: 'Not sent yet', color: undefined },
  sending: { word: 'Sending…', color: undefined },
  unknown: { word: 'May have been sent', color: 'text-pending-text' },
};

type Result = keyof typeof RESULTS;

export function resultOf(run: ReminderRun | null): Result {
  if (!run) return 'unsent';
  if (run.status === 'attempting') return 'sending';
  return run.status === 'sent' || run.status === 'unknown' ? run.status : 'failed';
}

export function ResultMark({ status }: { status: Result }) {
  const { word, color } = RESULTS[status];
  return (
    <p className={cx('flex items-center gap-1.75 text-small font-bold', color)}>
      <StatusDot status={status} small />
      {word}
    </p>
  );
}

/** The page is where to look: to share it, or to see whether the line arrived. */
export const opensPage = (run: ReminderRun) => run.code === 'not_shared' || run.status === 'unknown';

export type RowNotice = {
  text: string;
  action?: { label: string; name?: string; onClick?: () => void; href?: string };
};

export function ReminderRow(props: {
  reminder: ReminderView;
  /** The server's time, to name the day of the last send. */
  now: Date;
  /** As the switch shows it, which may be ahead of the reminder. */
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  /** The switch is being saved. */
  saving?: boolean;
  /** A warning that belongs to this row, shown under it. */
  notice?: RowNotice;
}) {
  const { reminder, now } = props;
  const last = reminder.last;
  const schedule = scheduleWords(reminder.schedule);
  const status = resultOf(last);
  // Missing while nothing was ever sent.
  const when = last ? whenWords(last.at, now) : undefined;
  const manageHref = `#/reminders/${reminder.id}`;
  // The folded row has one mark for what matters most now, and all of it in words.
  const state = !props.enabled ? 'paused' : reminder.willRetry ? 'checking' : status;
  const words = [!props.enabled && 'Paused', state === 'checking' && 'Will try again', RESULTS[status].word, when]
    .filter(Boolean)
    .join(' · ');
  const manage = `Manage ${reminder.name}`;

  return (
    <ListRow
      lead={
        <Switch
          label={`${reminder.name} reminder`}
          checked={props.enabled}
          busy={props.saving}
          onChange={(event) => props.onToggle(event.target.checked)}
        />
      }
      title={reminder.name}
      description={
        <span className="flex">
          <span title={schedule} className="max-w-7/10 shrink-0 overflow-hidden text-ellipsis whitespace-pre">
            {/* A long schedule leaves the page name some room. */}
            {schedule} ·{' '}
          </span>
          {/* The title is what gets cut, so the mark stays. The focus ring is drawn inside: the
              row clips whatever sticks out. The 3 px on each side keep it off the text. */}
          <a
            href={reminder.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={reminder.pageTitle}
            className="relative -ms-[3px] flex min-w-0 items-center px-[3px] font-semibold text-accent underline underline-offset-2 focus-visible:-outline-offset-3 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-[11px] max-sm:after:absolute max-sm:after:inset-x-0 max-sm:after:-inset-y-[11px]"
          >
            <span className="truncate">{reminder.pageTitle}</span>
            <ArrowSquareOutIcon aria-hidden className="ms-1 size-3 shrink-0" />
          </a>
        </span>
      }
      detail={
        <div className="tabular-nums">
          <ResultMark status={status} />
          {when && <p className="text-meta text-muted">{when}</p>}
        </div>
      }
      folded={{
        mark: (
          <Tooltip mark label={words} text={words}>
            <StatusDot status={state} small />
          </Tooltip>
        ),
        time: last ? shortWhen(last.at, now) : undefined,
      }}
      action={
        <>
          <span data-wide>
            <Button aria-label={manage} href={manageHref}>
              Manage
            </Button>
          </span>
          <span data-narrow>
            <Button aria-label={manage} title="Manage" icon={<PencilSimpleIcon />} href={manageHref} />
          </span>
        </>
      }
    >
      {props.notice && (
        <Banner className="mx-2 mb-2" action={props.notice.action}>
          {props.notice.text}
        </Banner>
      )}
    </ListRow>
  );
}
