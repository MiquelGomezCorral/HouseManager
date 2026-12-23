import { BellIcon } from '@phosphor-icons/react/Bell';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/MagnifyingGlass';
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { QuestionIcon } from '@phosphor-icons/react/Question';
import { useEffect, useRef, useState } from 'react';
import type { ReminderView } from '@/server/reminders-types.ts';
import type { AppState } from '@/server/routes.ts';
import { send } from '@/web/functions/api.ts';
import type { TabProps } from '@/web/constants/tabs.ts';
import { useReturnFocus } from '@/web/functions/useRoute.ts';
import { Banner } from '@/web/components/Banner.tsx';
import { Button } from '@/web/components/Button.tsx';
import { EmptyState } from '@/web/components/EmptyState.tsx';
import { InfoLine } from '@/web/components/InfoLine.tsx';
import { List, ListSkeleton } from '@/web/components/List.tsx';
import { PageTitle } from '@/web/components/PageTitle.tsx';
import { ForgetDialog, KeyCard, KeyDialog, PersonDialog } from './NotionConnection.tsx';
import { HelpDialog } from './NotionSteps.tsx';
import { ReminderPage } from './ReminderPage.tsx';
import { opensPage, ReminderRow, type RowNotice } from './ReminderRow.tsx';

const ABOUT = 'Notion notifies you on the schedule you set.';

/** The list, or the page at #/reminders/new or #/reminders/<id>. */
export function RemindersTab({ state, unreachable, path }: TabProps) {
  if (path.length > 0 && state) {
    return <ReminderRoute key={path.join('/')} state={state} unreachable={unreachable} path={path} />;
  }
  if (path.length > 0) {
    return <p className="text-small text-muted">Loading…</p>;
  }
  if (!state) {
    return (
      <>
        <PageTitle note={ABOUT}>Reminders</PageTitle>
        {/* With no server there is nothing to wait for; the banner above says why. */}
        {!unreachable && (
          <>
            {/* The connection line's place, so the list does not jump when it comes. */}
            <div aria-hidden className="mb-2 h-8.5 max-sm:h-20" />
            <ListSkeleton label="Loading reminders…" />
          </>
        )}
      </>
    );
  }
  return <Reminders state={state} />;
}

function ReminderRoute({ state, unreachable, path }: { state: AppState; unreachable: boolean; path: string[] }) {
  const [id] = path;
  const adding = path.length === 1 && id === 'new';
  const found = path.length === 1 ? state.reminders.find((each) => each.id === id) : undefined;
  // Deleted elsewhere, the page stays with what was typed and last seen.
  const [seen, setSeen] = useState(found);
  if (found && found !== seen) setSeen(found);
  const reminder = found ?? seen;
  if (!adding && !reminder) {
    return (
      <EmptyState
        icon={<MagnifyingGlassIcon />}
        title="Reminder not found"
        text="It may have been deleted."
        action={
          <Button variant="primary" size="lg" href="#/reminders">
            Back to Reminders
          </Button>
        }
      />
    );
  }
  return (
    <ReminderPage reminder={reminder} notion={state.notion} now={new Date(state.now)} unreachable={unreachable} />
  );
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
  if (!last || (last.status !== 'failed' && last.status !== 'unknown')) {
    return undefined;
  }
  if (reminder.willRetry) {
    return { text: 'Not sent. It will be tried again.' };
  }
  const text = SHORT[last.code ?? ''] ?? last.error ?? 'Not sent.';
  if (last.code === 'key' && connected) {
    return { text, action: { label: 'Change key', onClick: changeKey } };
  }
  if (opensPage(last)) {
    // The name starts with the words on screen, for voice control.
    const name = `Open page of ${reminder.name} in Notion`;
    return { text, action: { label: 'Open page', name, href: reminder.pageUrl } };
  }
  return { text };
}

function Reminders({ state }: { state: AppState }) {
  const { reminders, notion } = state;
  const now = new Date(state.now);
  useReturnFocus();
  const [asking, setAsking] = useState<'key' | 'person' | 'forget' | 'help'>();
  const [toggles, setToggles] = useState<Record<string, Toggle>>({});

  const closeAsking = () => setAsking(undefined);
  const newButton = (
    <Button variant="primary" size="lg" icon={<PlusIcon />} href="#/reminders/new" data-primary>
      New reminder
    </Button>
  );
  const setToggle = (id: string, toggle: Toggle) => setToggles((all) => ({ ...all, [id]: toggle }));

  // A control that goes away with its own job (Forget key, Connect) takes the focus with it:
  // the next one gets it, never the page body.
  const root = useRef<HTMLDivElement>(null);
  const used = useRef(false);
  useEffect(() => {
    if (!used.current || document.activeElement !== document.body) return;
    const tab = root.current!;
    const next = tab.querySelector<HTMLElement>('[data-primary]');
    // The page stays where the user left it.
    (next ?? tab.querySelector<HTMLElement>('input, button'))?.focus({ preventScroll: true });
  }, [asking, notion.connected, notion.notifyUserId, reminders.length]);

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
    <div
      ref={root}
      onFocus={() => {
        used.current = true;
      }}
    >
      <PageTitle
        note={ABOUT}
        action={notion.connected && reminders.length > 0 ? newButton : undefined}
        // The first screen shows the steps itself.
        aside={
          (notion.connected || reminders.length > 0) && (
            <Button
              variant="plain"
              icon={<QuestionIcon />}
              aria-label="How to set up Notion"
              onClick={() => setAsking('help')}
            />
          )
        }
      >
        Reminders
      </PageTitle>
      {/* The gap under the connection line is the one under the legend of the Devices tab. */}
      <div className="grid gap-2">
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
                · reminders notify <strong className="font-strong text-ink">{notion.notifyUserName}</strong>
              </>
            )}
          </InfoLine>
        )}
        {notion.connected && !notion.notifyUserId && (
          <Banner
            action={notion.people.length > 0 ? { label: 'Choose', onClick: () => setAsking('person') } : undefined}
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
                  reminder={reminder}
                  now={now}
                  enabled={stored ? reminder.enabled : (change?.value ?? reminder.enabled)}
                  saving={change?.value !== undefined && change.savedAt === undefined}
                  onToggle={(value) => void toggle(reminder, value)}
                  notice={
                    unsaved
                      ? { text: `Not saved. ${unsaved}` }
                      : noticeOf(reminder, notion.connected, () => setAsking('key'))
                  }
                />
              );
            })}
          </List>
        )}
      </div>

      {asking === 'key' && <KeyDialog onClose={closeAsking} />}
      {asking === 'person' && <PersonDialog notion={notion} onClose={closeAsking} />}
      {asking === 'forget' && <ForgetDialog onClose={closeAsking} />}
      {asking === 'help' && <HelpDialog onClose={closeAsking} />}
    </div>
  );
}
