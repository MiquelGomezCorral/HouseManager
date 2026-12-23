// The frame around every page: top bar, notices and the current tab.
import { HouseIcon } from '@phosphor-icons/react/House';
import { useEffect } from 'react';
import { useAppState } from '../api.ts';
import { Banner } from '../ui/Banner.tsx';
import { tabs } from './tabs.ts';
import { ThemeSwitch } from './ThemeSwitch.tsx';
import { useTab } from './useTab.ts';

export function Shell() {
  const tab = useTab();
  const { state, unreachable, now } = useAppState();

  useEffect(() => {
    document.title = `${tab.label} · HouseManager`;
  }, [tab]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex min-h-14.5 w-full max-w-wrap items-center gap-6 px-5 max-sm:gap-2.5 max-sm:px-3.5">
          <span className="flex shrink-0 items-center gap-2 text-brand font-heavy">
            <HouseIcon aria-hidden weight="fill" className="size-6 text-accent" />
            <span className="max-sm:sr-only">HouseManager</span>
          </span>
          <nav aria-label="Main" className="flex min-w-0 gap-2 max-sm:gap-1">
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
      <main className="mx-auto w-full max-w-wrap px-5 pt-4.5 pb-14 max-sm:px-3.5">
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
        <tab.View state={state} unreachable={unreachable} now={now} />
      </main>
    </>
  );
}
