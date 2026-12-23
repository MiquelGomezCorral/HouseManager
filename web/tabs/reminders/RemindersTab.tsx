import { BellIcon } from '@phosphor-icons/react/Bell';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { useEffect, useRef, useState } from 'react';
import type { ReminderView } from '../../../server/reminders-types.ts';
import type { AppState } from '../../../server/routes.ts';
import { send } from '../../api.ts';
import type { TabProps } from '../../app/tabs.ts';
import { Banner } from '../../ui/Banner.tsx';
import { Button } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { InfoLine } from '../../ui/InfoLine.tsx';
import { List, ListSkeleton } from '../../ui/List.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';
import { ForgetDialog, KeyCard, KeyDialog, PersonDialog } from './Connection.tsx';
import { ReminderDialog } from './ReminderDialog.tsx';
import { opensPage, ReminderRow, resultOf, type RowNotice } from './ReminderRow.tsx';
import { scheduleWords, whenWords } from './words.ts';

export function RemindersTab({ state, unreachable }: TabProps) {
  if (!state) {
    return (
      <>
        <PageTitle>Reminders</PageTitle>
        {/* With no server there is nothing to wait for; the banner above says why. */}
        {!unreachable && (
          <>
            {/* The connection line's place, so the list does not jump when it comes. */}
            <div aria-hidden className="mb-3 h-8.5 max-sm:h-18.5" />
            <ListSkeleton label="Loading reminders…" />
          </>
        )}
      </>
    );
  }
  return <Reminders state={state} unreachable={unreachable} />;
}

/** A switch as the user set it, until the state holds the change. */
type Toggle = {
  value?: boolean;
  savedAt?: string;
  error?: string;
  /** The last send when saving failed: a later one is news, and takes the warning's place. */
  after?: string;
};

/** The row has one short line, on a phone too; "Manage" shows the whole error. */
const SHORT: Record<string, string> = {
  not_shared: 'Page not shared.',
  key: 'Notion refused the key.',
  forbidden: 'The integration is not allowed to write.',
  archived: 'The page is in the Notion trash.',
  busy: 'Notion was limiting requests.',
  conflict: 'Notion was changing the page.',
  refused: 'Notion refused the line.',
  unreachable: 'Notion could not be reached.',
  unconfirmed: 'Check the page first.',
};

function noticeOf(reminder: ReminderView, connected: boolean, changeKey: () => void): RowNotice | undefined {
  const { last } = reminder;
  if (!last || (last.status !== 'failed' && last.status !== 'unknown')) return undefined;
  if (reminder.willRetry) return { text: 'Not sent. It will be tried again.' };
  const text = SHORT[last.code ?? ''] ?? last.error ?? 'Not sent.';
  if (last.code === 'key' && connected) return { text, action: { label: 'Change key', onClick: changeKey } };
  if (opensPage(last)) {
    // The name starts with the words on screen, for voice control.
    const name = `Open page of ${reminder.name} in Notion`;
    return { text, action: { label: 'Open page', name, href: reminder.pageUrl } };
  }
  return { text };
}

function Reminders({ state, unreachable }: { state: AppState; unreachable: boolean }) {
  const { reminders, notion } = state;
  const now = new Date(state.now);
  // The reminder in the dialog as last seen, or "new".
  const [open, setOpen] = useState<ReminderView | 'new'>();
  const [asking, setAsking] = useState<'key' | 'person' | 'forget'>();
  const [toggles, setToggles] = useState<Record<string, Toggle>>({});

  // Keeps the live one: deleted elsewhere, the dialog stays with what was typed and last seen.
  const live = typeof open === 'object' ? reminders.find(({ id }) => id === open.id) : undefined;
  if (live && live !== open) setOpen(live);
  const managed = open === 'new' ? undefined : (live ?? open);
  const close = () => setOpen(undefined);
  const closeAsking = () => setAsking(undefined);
  const newButton = (
    <Button variant="primary" icon={<PlusIcon />} onClick={() => setOpen('new')} data-primary>
      New reminder
    </Button>
  );
  const setToggle = (id: string, toggle: Toggle) => setToggles((all) => ({ ...all, [id]: toggle }));

  // A control that goes away with its own job (the first add, a delete, Forget key, Connect)
  // takes the focus with it: the next one gets it, never the page body.
  const root = useRef<HTMLDivElement>(null);
  const used = useRef(false);
  useEffect(() => {
    if (!used.current || document.activeElement !== document.body) return;
    const tab = root.current!;
    const next = tab.querySelector<HTMLElement>('[data-primary]');
    // The page stays where the user left it.
    (next ?? tab.querySelector<HTMLElement>('input, button'))?.focus({ preventScroll: true });
    // Not "open" itself: it changes with every poll, which must not move the focus.
  }, [open === undefined, asking, notion.connected, notion.notifyUserId, reminders.length]);

  async function toggle({ id, last }: ReminderView, value: boolean) {
    setToggle(id, { value });
    try {
      const { savedAt } = await send<{ savedAt: string }>('PUT', `/api/reminders/${id}`, { enabled: value });
      setToggle(id, { value, savedAt });
    } catch (error) {
      setToggle(id, { error: (error as Error).message, after: last?.at });
    }
  }

  return (
    <div ref={root} onFocus={() => (used.current = true)}>
      <PageTitle action={notion.connected && reminders.length > 0 ? newButton : undefined}>
        Reminders
      </PageTitle>
      <div className="grid gap-3">
        {notion.connected && (
          <InfoLine
            actions={
              <>
                <Button variant="ghost" onClick={() => setAsking('key')}>
                  Change key
                </Button>
                {notion.people.length > 1 && (
                  <Button variant="ghost" onClick={() => setAsking('person')}>
                    Change person
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setAsking('forget')}>
                  Forget key
                </Button>
              </>
            }
          >
            Connected to Notion as <strong className="font-strong text-ink">{notion.workspaceName}</strong>
            {notion.notifyUserName && (
              <>
                {' '}
                · reminders notify{' '}
                <strong className="font-strong text-ink">{notion.notifyUserName}</strong>
              </>
            )}
          </InfoLine>
        )}
        {notion.connected && !notion.notifyUserId && (
          <Banner
            action={
              notion.people.length > 0 ? { label: 'Choose', onClick: () => setAsking('person') } : undefined
            }
          >
            Nobody to notify, so nothing is sent.
          </Banner>
        )}
        {!notion.connected && reminders.length > 0 && (
          <Banner action={{ label: 'Connect', onClick: () => setAsking('key') }}>
            Not connected. Reminders are not sent.
          </Banner>
        )}
        {!notion.connected && reminders.length === 0 && <KeyCard />}
        {notion.connected && reminders.length === 0 && (
          <EmptyState
            icon={<BellIcon />}
            title="No reminders yet"
            text="Add one and Notion will notify you on schedule."
            action={newButton}
          />
        )}
        {reminders.length > 0 && (
          <List label="Reminders">
            {reminders.map((reminder) => {
              const change = toggles[reminder.id];
              // ISO times of the server compare as text.
              const stored = change?.savedAt !== undefined && state.now >= change.savedAt;
              const unsaved = change?.after === reminder.last?.at ? change?.error : undefined;
              return (
                <ReminderRow
                  key={reminder.id}
                  name={reminder.name}
                  schedule={scheduleWords(reminder.schedule)}
                  page={{ title: reminder.pageTitle, url: reminder.pageUrl }}
                  enabled={stored ? reminder.enabled : (change?.value ?? reminder.enabled)}
                  saving={change?.value !== undefined && change.savedAt === undefined}
                  onToggle={(value) => void toggle(reminder, value)}
                  status={resultOf(reminder.last)}
                  when={reminder.last ? whenWords(reminder.last.at, now) : undefined}
                  notice={
                    unsaved
                      ? { text: `Not saved. ${unsaved}` }
                      : noticeOf(reminder, notion.connected, () => setAsking('key'))
                  }
                  onManage={() => setOpen(reminder)}
                />
              );
            })}
          </List>
        )}
      </div>

      {open && (
        <ReminderDialog
          reminder={managed}
          notion={notion}
          now={now}
          unreachable={unreachable}
          onClose={close}
        />
      )}
      {asking === 'key' && <KeyDialog onClose={closeAsking} />}
      {asking === 'person' && <PersonDialog notion={notion} onClose={closeAsking} />}
      {asking === 'forget' && <ForgetDialog onClose={closeAsking} />}
    </div>
  );
}
