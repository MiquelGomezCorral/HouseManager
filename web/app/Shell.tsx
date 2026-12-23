// The frame around every page: top bar, notices and the current tab.
import { ArrowLeftIcon } from '@phosphor-icons/react/ArrowLeft';
import { HouseIcon } from '@phosphor-icons/react/House';
import { useEffect } from 'react';
import { useAppState } from '../api.ts';
import { Banner } from '../ui/Banner.tsx';
import { cx } from '../ui/cx.ts';
import { tabs } from './tabs.ts';
import { ThemeSwitch } from './ThemeSwitch.tsx';
import { closePage, useRoute } from './useRoute.ts';

const brand = 'flex items-center gap-2 text-brand font-heavy';

export function Shell() {
  const { tab, path } = useRoute();
  const onPage = path.length > 0;
  const { state, unreachable, now } = useAppState();

  useEffect(() => {
    document.title = `${tab.label} · HouseManager`;
  }, [tab]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        {/* As wide as a form page on every address, so nothing in the bar moves. */}
        <div className="mx-auto flex min-h-14.5 w-full max-w-page items-center gap-4 px-5 max-sm:gap-2.5 max-sm:px-3.5">
          {/* On a page the way back to its list takes the brand's place, in the same box. */}
          <div className="grid shrink-0 *:col-start-1 *:row-start-1">
            <span className={cx(brand, onPage && 'invisible')}>
              <HouseIcon aria-hidden weight="fill" className="size-6 text-accent" />
              <span className="max-sm:sr-only">HouseManager</span>
            </span>
            {onPage && (
              <a
                href={`#/${tab.id}`}
                onClick={(event) => {
                  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  closePage(`#/${tab.id}`);
                }}
                className={cx(brand, 'justify-self-start rounded-control hover:underline')}
              >
                <ArrowLeftIcon aria-hidden className="size-6 text-accent" />
                {/* On a phone the arrow alone, as the brand is the house alone. */}
                <span className="max-sm:sr-only">{tab.label}</span>
              </a>
            )}
          </div>
          <nav aria-label="Main" className="ms-auto flex min-w-0 gap-2 max-sm:gap-1">
            {tabs
              .filter((entry) => entry.inBar)
              .map((entry) => (
                <a
                  key={entry.id}
                  href={`#/${entry.id}`}
                  aria-current={entry === tab ? 'page' : undefined}
                  className="inline-flex min-h-tap min-w-26 items-center justify-center rounded-control border-2 border-transparent px-4.5 font-strong text-muted not-aria-[current=page]:hover:bg-inset not-aria-[current=page]:hover:text-ink aria-[current=page]:border-accent aria-[current=page]:bg-accent-soft aria-[current=page]:text-on-accent-soft max-sm:min-w-0 max-sm:px-2.5 forced-colors:not-aria-[current=page]:border-[Canvas]"
                >
                  {entry.label}
                </a>
              ))}
          </nav>
          <ThemeSwitch />
        </div>
      </header>
      <main className={cx('mx-auto w-full px-5 pt-4.5 pb-14 max-sm:px-3.5', onPage ? 'max-w-page' : 'max-w-wrap')}>
        {(unreachable || Boolean(state?.banners.length)) && (
          <div className="mb-3 grid gap-2">
            {unreachable && (
              <Banner>
                {state ? 'Server unreachable. Showing the last data.' : 'Server unreachable.'}
              </Banner>
            )}
            {state?.banners.map((text) => <Banner key={text}>{text}</Banner>)}
          </div>
        )}
        <tab.View state={state} unreachable={unreachable} now={now} path={path} />
      </main>
    </>
  );
}
