// Hash routing: "#/reminders" shows a tab, an unknown hash goes to the first one.
import { useEffect, useSyncExternalStore } from 'react';
import { type Tab, tabs } from './tabs.ts';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useTab(): Tab {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const found = tabs.find((tab) => hash === `#/${tab.id}`);

  useEffect(() => {
    // replace() adds no history entry, so Back still leaves the page.
    if (hash && !found) window.location.replace(`#/${tabs[0].id}`);
  }, [hash, found]);

  return found ?? tabs[0];
}
