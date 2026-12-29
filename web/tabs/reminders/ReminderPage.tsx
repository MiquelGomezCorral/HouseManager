// The page of a new reminder and of a saved one.
import { BellIcon } from '@phosphor-icons/react/Bell';
import { CalendarBlankIcon } from '@phosphor-icons/react/CalendarBlank';
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/PaperPlaneTilt';
import { TrashIcon } from '@phosphor-icons/react/Trash';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { NotionView, ReminderView } from '@/server/reminders-types.ts';
import { type RequestError, send, useBackOnline } from '@/web/functions/api.ts';
import { closePage } from '@/web/functions/useRoute.ts';
import { ConfirmDialog } from '@/web/components/ConfirmDialog.tsx';
import { TextAreaField, TextField } from '@/web/components/Field.tsx';
import { fieldGrid, FormPage, Group, type PageSection } from '@/web/components/FormPage.tsx';
import { useDiscard } from '@/web/functions/useDiscard.ts';
import { LastResult, useSendNow } from './LastResult.tsx';
import { PageField } from './PageField.tsx';
import { draftOf, type Draft, scheduleOf } from './page/draft.ts';
import { ScheduleGroup } from './page/ScheduleGroup.tsx';
import { dayOf, whenWords } from './words.ts';

// The server's refusals that belong to a field, by their code.
const FIELDS = ['name', 'message', 'days', 'n', 'startDate', 'time'];
const PAGE_FAULTS = ['page', 'not_shared', 'archived', 'refused'];

/** Mounted while open, so each opening starts clean. Without a reminder it makes a new one. */
export function ReminderPage(props: {
  reminder?: ReminderView;
  notion: NotionView;
  now: Date;
  unreachable: boolean;
}) {
  const saved = props.reminder;
  const [initial] = useState(() => draftOf(saved, dayOf(props.now)));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState<'save' | 'delete'>();
  const [failure, setFailure] = useState<RequestError>();
  const [confirming, setConfirming] = useState(false);
  // Where the list puts the focus: this reminder's "Manage", else "New reminder".
  const back = saved ? `a[href="#/reminders/${saved.id}"]` : '[data-primary]';
  const discard = useDiscard(() => closePage('#/reminders', back));
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const sendNow = useSendNow(saved, props.unreachable);
  useBackOnline(props.unreachable, setFailure);

  const set = (change: Partial<Draft>) => {
    setDraft((before) => ({ ...before, ...change }));
  };
  /** A pick from a list says so itself: the form hears only what is typed. */
  const picked = () => {
    discard.edited();
    setFailure(undefined);
  };
  const canSend = props.notion.connected && props.notion.notifyUserId !== '';
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  // A form typed back to what is saved has nothing to lose.
  useEffect(() => {
    if (!dirty) discard.clean();
  });
  // The question and the form each show only their own refusal.
  const ask = (on: boolean) => {
    setFailure(undefined);
    setConfirming(on);
  };

  // A refused field gets the focus, and its words come into view with it.
  useEffect(() => {
    if (!failure || ![...FIELDS, ...PAGE_FAULTS].includes(failure.code ?? '')) return;
    // The refused days first: a page that Notion does not find is marked too, and comes before them.
    const input =
      form.current?.querySelector<HTMLElement>('[data-refused]') ??
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input');
    input?.focus();
    (input?.closest('fieldset') ?? input?.parentElement)?.scrollIntoView({ block: 'nearest' });
  }, [failure]);

  async function request(kind: 'save' | 'delete', action: () => Promise<unknown>, focus: string) {
    if (busy) return;
    setBusy(kind);
    setFailure(undefined);
    try {
      await action();
      closePage('#/reminders', focus);
    } catch (error) {
      setFailure(error as RequestError);
      setBusy(undefined);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { name, message } = draft;
    // An untouched page is not sent, so the rest saves while Notion cannot be reached.
    const page = saved && draft.page === initial.page ? undefined : draft.page;
    const body = { name, message, page, schedule: scheduleOf(draft) };
    void request(
      'save',
      () => (saved ? send('PUT', `/api/reminders/${saved.id}`, body) : send('POST', '/api/reminders', body)),
      back,
    );
  }

  /** The server says when; a changed schedule gets its date once it is saved. */
  function nextWords(reminder: ReminderView): string {
    if (!reminder.enabled) {
      return 'Switched off: nothing is sent.';
    }
    if (JSON.stringify(scheduleOf(draft)) !== JSON.stringify(scheduleOf(initial))) {
      return 'Next send: shown after saving.';
    }
    if (!reminder.next) {
      return 'Next send: none.';
    }
    return `Next send: ${whenWords(reminder.next, props.now)}${canSend ? '' : ', once set up'}.`;
  }

  const code = failure?.code ?? '';
  const fieldError = (field: string) => (code === field ? failure?.message : undefined);
  const pageError = PAGE_FAULTS.includes(code) ? failure?.message : undefined;
  const footerError =
    confirming || FIELDS.includes(code) || PAGE_FAULTS.includes(code) ? undefined : failure?.message;

  // What saving cannot unblock comes first.
  const blocked = !props.notion.connected
    ? 'Connect to Notion to send.'
    : !canSend
      ? 'Choose who to notify first.'
      : dirty
        ? 'Save your changes first.'
        : undefined;

  const sections: PageSection[] = [
    { id: 'reminder', label: 'What to send', icon: <BellIcon /> },
    { id: 'schedule', label: 'When to send', icon: <CalendarBlankIcon /> },
    ...(saved ? [{ id: 'last', label: 'Last result', icon: <PaperPlaneTiltIcon /> }] : []),
  ];

  return (
    <form
      id={formId}
      ref={form}
      noValidate
      onSubmit={submit}
      onChange={() => {
        discard.edited();
        setFailure(undefined);
      }}
    >
      <FormPage
        eyebrow={saved ? 'Edit reminder' : 'Add reminder'}
        title={draft.name.trim() || 'New reminder'}
        sections={sections}
        actions={
          saved && [
            {
              label: 'Send now',
              icon: <PaperPlaneTiltIcon />,
              disabled: Boolean(blocked) || sendNow.running,
              note: blocked,
              onSelect: () => {
                document.getElementById('last')!.scrollIntoView({ block: 'nearest' });
                void sendNow.send();
              },
            },
            {
              label: 'Delete',
              icon: <TrashIcon />,
              danger: true,
              disabled: busy === 'save',
              onSelect: () => ask(true),
            },
          ]
        }
        error={footerError}
        formId={formId}
        discard={discard}
        saving={busy === 'save'}
        busy={Boolean(busy)}
      >
        <Group id="reminder" title="What to send" help="The Notion page and the message you get there.">
          <div className={fieldGrid}>
            <TextField
              label="Name"
              required
              placeholder="Water the fern…"
              autoComplete="off"
              value={draft.name}
              onChange={(event) => set({ name: event.target.value })}
              error={fieldError('name')}
              data-autofocus={saved ? undefined : true}
            />
            <PageField
              value={draft.page}
              onChange={(page) => set({ page })}
              connected={props.notion.connected}
              saved={saved && { pageId: saved.pageId, title: saved.pageTitle }}
              error={pageError}
              unreachable={props.unreachable}
            />
            <TextAreaField
              label="Message Notion will show"
              required
              placeholder="The fern needs water…"
              rows={3}
              value={draft.message}
              onChange={(event) => set({ message: event.target.value })}
              error={fieldError('message')}
              className="col-span-full"
            />
          </div>
        </Group>

        <ScheduleGroup
          draft={draft}
          set={set}
          fieldError={fieldError}
          picked={picked}
          next={saved && nextWords(saved)}
        />

        {saved && (
          <Group id="last" title="Last result">
            <LastResult
              reminder={saved}
              now={props.now}
              running={sendNow.running}
              refusal={sendNow.refusal}
              blocked={blocked}
            />
          </Group>
        )}
      </FormPage>

      {confirming && (
        <ConfirmDialog
          title={`Delete ${saved!.name}?`}
          verb="Delete reminder"
          icon={<TrashIcon />}
          busy={busy === 'delete'}
          error={failure?.message}
          onConfirm={() =>
            void request('delete', () => send('DELETE', `/api/reminders/${saved!.id}`), '[data-primary]')
          }
          onClose={() => {
            if (!busy) ask(false);
          }}
        >
          <p>It stops being sent. A line it already added to the page is still removed later.</p>
        </ConfirmDialog>
      )}
    </form>
  );
}
