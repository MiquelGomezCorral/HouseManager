import { MoonIcon } from '@phosphor-icons/react/Moon';
import { SunIcon } from '@phosphor-icons/react/Sun';
import { useState, useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function subscribe(onChange: () => void) {
  darkQuery.addEventListener('change', onChange);
  return () => darkQuery.removeEventListener('change', onChange);
}

const options = [
  { theme: 'light', label: 'Light theme', Icon: SunIcon },
  { theme: 'dark', label: 'Dark theme', Icon: MoonIcon },
] as const;

export function ThemeSwitch() {
  const systemDark = useSyncExternalStore(subscribe, () => darkQuery.matches);
  // index.html sets data-theme from the saved choice before the first paint.
  const [choice, setChoice] = useState(() => document.documentElement.dataset.theme as Theme | undefined);
  const current = choice ?? (systemDark ? 'dark' : 'light');

  function pick(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('hm-theme', theme);
    } catch {
      // Storage is blocked: the choice lasts until the page reloads.
    }
    setChoice(theme);
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex shrink-0 rounded-control border border-control-border bg-surface"
    >
      {options.map(({ theme, label, Icon }) => (
        <button
          key={theme}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={current === theme}
          onClick={() => pick(theme)}
          className="grid h-8 w-10 max-sm:h-10 place-items-center text-muted first:rounded-l-[7px] last:rounded-r-[7px] hover:text-ink aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft forced-colors:aria-pressed:border-2"
        >
          <Icon aria-hidden className="size-4.25" />
        </button>
      ))}
    </div>
  );
}
