// Hash routing: "#/reminders" shows a tab, "#/reminders/new" a page under it. An unknown tab
// goes to the first one.
import { useEffect, useSyncExternalStore } from 'react';
import { type Tab, tabs } from '@/web/constants/tabs.ts';

/** The address before this one, for closePage(); null before the first change. */
let previous: string | null = null;
window.addEventListener('hashchange', (event) => {
  previous = new URL(event.oldURL).hash;
});

/** What the list focuses once a page has closed over to it: a CSS selector. */
let returnTo: string | undefined;

/** For the list a page returns to. It waits for the element, which may come with the next state. */
export function useReturnFocus() {
  useEffect(() => {
    const target = returnTo && document.querySelector<HTMLElement>(returnTo);
    if (!target) return;
    returnTo = undefined;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
  });
}

/**
 * Leaves a page for its list. Where the list is what came before, it goes back, so that Back
 * does not return to the page just left.
 */
export function closePage(list: string, focus?: string) {
  returnTo = focus;
  // With no hash yet the first tab's list was showing.
  if (previous === list || (previous === '' && list === `#/${tabs[0].id}`)) window.history.back();
  else window.location.replace(list);
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): { tab: Tab; path: string[] } {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const [, id, ...path] = hash.split('/');
  const found = tabs.find((tab) => tab.id === id);

  useEffect(() => {
    // replace() adds no history entry, so Back still leaves the page.
    if (hash && !found) window.location.replace(`#/${tabs[0].id}`);
  }, [hash, found]);

  return found ? { tab: found, path: path.filter(Boolean) } : { tab: tabs[0], path: [] };
}
