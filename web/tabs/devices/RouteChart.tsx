// The last 24 hours: one strip per route, each minute answered, failed or not checked.
import { Fragment, useId } from 'react';
import { cx } from '@/web/functions/cx.ts';
import { summary } from './words.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Strip height in px; the bar is inset in it and a failed mark fills it. */
const HEIGHT = 29;

type Strip = { key: string; label: string; slots?: string };

/** Each run of one mark, as where it starts and how long it is, in percent of the day. */
const runs = (slots: string, mark: '0' | '1') =>
  [...slots.matchAll(new RegExp(`${mark}+`, 'g'))].map((run) => ({
    x: `${(run.index / slots.length) * 100}%`,
    width: `${(run[0].length / slots.length) * 100}%`,
  }));

/** A line at each whole hour of the local clock, and where it stands in percent. */
function hoursFrom(start: number) {
  const first = new Date(start);
  first.setMinutes(0, 0, 0);
  const hours: { at: number; hour: number; major: boolean }[] = [];
  for (let time = first.getTime() + HOUR; time < start + DAY; time += HOUR) {
    const hour = new Date(time).getHours();
    hours.push({ at: ((time - start) / DAY) * 100, hour, major: hour % 4 === 0 });
  }
  return hours;
}

function StripSvg(props: { strip: Strip; failed: boolean; hours: ReturnType<typeof hoursFrom>; last: boolean }) {
  const { strip, hours } = props;
  const id = useId();
  const hatch = `${id}hatch`;
  const bar = `${id}bar`;
  let spoken = props.failed ? 'not read' : 'loading';
  if (strip.slots) spoken = summary([strip.slots]);
  return (
    <svg
      role="img"
      aria-label={`${strip.label}: ${spoken}`}
      height={HEIGHT}
      className="block w-full overflow-visible"
    >
      <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="5" height="5" className="fill-surface" />
        <rect width="2" height="5" className="fill-control-border" />
      </pattern>
      <clipPath id={bar}>
        <rect y="5" width="100%" height={HEIGHT - 10} rx="4" />
      </clipPath>
      <g clipPath={`url(#${bar})`}>
        {/* The hatch is what shows through where nothing was checked. A fill class would hide it. */}
        {strip.slots ? (
          <rect width="100%" height={HEIGHT} fill={`url(#${hatch})`} />
        ) : (
          <rect width="100%" height={HEIGHT} className="fill-inset" />
        )}
        {strip.slots &&
          runs(strip.slots, '1').map((run) => (
            <rect key={run.x} {...run} height={HEIGHT} className="fill-ok-mark stroke-ok-mark" />
          ))}
      </g>
      {/* The stroke keeps a single failed minute, 0.07% of the width, visible. */}
      {strip.slots &&
        runs(strip.slots, '0').map((run) => (
          <rect key={run.x} {...run} height={HEIGHT} strokeWidth="3" className="fill-down-mark stroke-down-mark" />
        ))}
      {/* Drawn last, over the failed marks too. They reach over the gap between two strips, so they read as one line. */}
      {hours.map((line) => (
        <line
          key={line.at}
          x1={`${line.at}%`}
          x2={`${line.at}%`}
          y1="-3"
          // Ending in the middle of the gap: an overlap would draw a darker dot.
          y2={HEIGHT + (line.major && props.last ? 5 : 3)}
          className={line.major ? 'stroke-ink/55' : 'stroke-ink/17'}
        />
      ))}
    </svg>
  );
}

const key = 'inline-flex items-center gap-1.5';

/**
 * `end` is the minute of the last mark. A route without marks is loading, or could not be read.
 * After a failed read the marks of the last good one stay.
 */
export function RouteChart({ routes, end, failed }: { routes: Strip[]; end: number; failed: boolean }) {
  const start = end - DAY + 60_000;
  const hours = hoursFrom(start);
  const loaded = routes.flatMap((route) => route.slots ?? []);
  let found = 'Loading…';
  if (failed) found = 'Could not be read. Trying again.';
  else if (loaded.length > 0) found = summary(loaded);
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-bold">Last 24 hours</h3>
        {/* On a phone always a line of its own, so the strips do not move when the text arrives. */}
        <p
          role={failed ? 'status' : undefined}
          className={cx('text-small tabular-nums max-[40rem]:basis-full', failed && 'text-down-text')}
        >
          {found}
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,4rem)_minmax(0,1fr)] items-center gap-x-1 gap-y-1.5">
        {routes.map((route, index) => (
          <Fragment key={route.key}>
            <span className="truncate text-small font-strong" title={route.label}>
              {route.label}
            </span>
            {/* Room on both sides for half a time label. */}
            <div className="mx-3.75">
              <StripSvg strip={route} failed={failed} hours={hours} last={index === routes.length - 1} />
            </div>
          </Fragment>
        ))}
        <div aria-hidden className="relative col-start-2 mx-3.75 h-4.25 text-chip text-muted tabular-nums">
          {hours
            // A label close to the end would run into "now".
            .filter((line) => line.major && line.at < 88)
            .map((line) => (
              <span key={line.at} className="absolute -translate-x-1/2" style={{ left: `${line.at}%` }}>
                {String(line.hour).padStart(2, '0')}:00
              </span>
            ))}
          <span className="absolute left-full -translate-x-1/2">now</span>
        </div>
      </div>
      <ul
        aria-label="Legend"
        className="mt-1 flex flex-wrap items-center gap-x-4.5 gap-y-1.5 text-meta text-muted"
      >
        <li className={key}>
          <span aria-hidden className="h-2.5 w-3.5 rounded-[2px] bg-ok-mark" />
          Answered
        </li>
        <li className={key}>
          <span aria-hidden className="h-4.5 w-1.5 rounded-[1px] bg-down-mark" />
          Failed
        </li>
        <li className={key}>
          <span
            aria-hidden
            className="h-2.5 w-3.5 bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_3px,var(--color-control-border)_3px_5px)]"
          />
          Not checked
        </li>
      </ul>
    </div>
  );
}
