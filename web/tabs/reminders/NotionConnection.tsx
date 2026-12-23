// The Notion connection as the tab shows it: the key, who is notified, and forgetting the key.
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import type { NotionView } from '@/server/reminders-types.ts';
import { send } from '@/web/functions/api.ts';
import { Button } from '@/web/components/Button.tsx';
import { ConfirmDialog } from '@/web/components/ConfirmDialog.tsx';
import { DiscardDialog } from '@/web/components/DiscardDialog.tsx';
import { Dialog } from '@/web/components/Dialog.tsx';
import { TextField } from '@/web/components/Field.tsx';
import { SelectField } from '@/web/components/Select.tsx';
import { useDiscard } from '@/web/functions/useDiscard.ts';
import { NotionSteps } from './NotionSteps.tsx';

/** One change of the connection: busy, its refusal, and what to do when it worked. */
function useChange(method: 'PUT' | 'DELETE', done?: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // A refusal moves the focus to the field it is about.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (error) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);
  async function run(body?: unknown) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await send(method, '/api/notion', body);
      done?.();
    } catch (failure) {
      setError((failure as Error).message);
      setBusy(false);
    }
  }
  return { form, busy, error, run, clearError: () => setError(undefined) };
}

function KeyField(props: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
  noteClassName?: string;
}) {
  return (
    <TextField
      label="Integration key"
      type="password"
      name="notion-key"
      // Not a sign-in: this keeps password managers from filling a saved password in.
      autoComplete="new-password"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      placeholder="Paste the integration key…"
      hint="The API token of your Notion connection."
      error={props.error}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      data-autofocus={props.autoFocus || undefined}
      className="min-w-0 flex-1"
      noteClassName={props.noteClassName}
    />
  );
}

/** The first screen: nothing to show until a key is saved. */
export function KeyCard() {
  const [key, setKey] = useState('');
  const change = useChange('PUT');
  return (
    <form
      ref={change.form}
      noValidate
      aria-labelledby="notion-connect"
      onSubmit={(event) => {
        event.preventDefault();
        void change.run({ key });
      }}
      // The key on one side, how to get it on the other; one under the other when narrow.
      className="grid gap-x-8 gap-y-5 rounded-card border border-border bg-surface p-4.25 shadow-card md:grid-cols-2"
    >
      <div>
        <h2 id="notion-connect" className="text-title font-bold">
          Connect to Notion
        </h2>
        <p className="mt-1 mb-3 text-small text-muted">
          Each reminder is a line this app adds to a Notion page, which notifies you.
        </p>
        <div className="flex items-start gap-2 max-sm:flex-col max-sm:items-stretch">
          <KeyField
            value={key}
            error={change.error}
            onChange={(value) => {
              setKey(value);
              change.clearError();
            }}
          />
          {/* Level with the input, under the field's label. */}
          {/* Wide enough for the busy label, so the field beside it keeps its width. */}
          <Button variant="primary" type="submit" busy={change.busy} className="min-w-33 sm:mt-5.5">
            {change.busy ? 'Connecting…' : 'Connect'}
          </Button>
        </div>
      </div>
      <div className="border-border max-md:border-t max-md:pt-4 md:border-s md:ps-8">
        <NotionSteps />
      </div>
      {/* The focus may be on the field already, and then moving it says nothing. */}
      <p role="alert" className="sr-only">
        {change.error}
      </p>
    </form>
  );
}

/** A small form in a dialog that saves part of the connection. Mount it to open it. */
function ConnectionDialog(props: {
  title: string;
  onClose: () => void;
  /** What Save sends. */
  body: unknown;
  /** "changed" is for a pick from a list, which sends the form no change event. */
  children: (error: string | undefined, changed: () => void) => ReactNode;
}) {
  const discard = useDiscard(props.onClose);
  const change = useChange('PUT', props.onClose);
  function changed() {
    discard.edited();
    change.clearError();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void change.run(props.body);
  }
  return (
    <>
      <Dialog
        onClose={() => {
          if (!change.busy) discard.leave();
        }}
        title={props.title}
        roomy
        footer={
          <>
            <Button variant="quiet" size="lg" onClick={discard.leave} disabled={change.busy}>
              Cancel
            </Button>
            <Button variant="primary" size="lg" type="submit" form="notion-form" busy={change.busy}>
              {change.busy ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <form ref={change.form} id="notion-form" noValidate onSubmit={submit} onChange={changed}>
          {props.children(change.error, changed)}
          <p role="alert" className="sr-only">
            {change.error}
          </p>
        </form>
      </Dialog>
      <DiscardDialog discard={discard} />
    </>
  );
}

export function KeyDialog({ onClose }: { onClose: () => void }) {
  const [key, setKey] = useState('');
  return (
    <ConnectionDialog title="Notion key" onClose={onClose} body={{ key }}>
      {/* Two lines: the hint takes one, a refused key two. */}
      {(error) => <KeyField value={key} onChange={setKey} error={error} autoFocus noteClassName="min-h-[2lh]" />}
    </ConnectionDialog>
  );
}

export function PersonDialog({ notion, onClose }: { notion: NotionView; onClose: () => void }) {
  const [person, setPerson] = useState(notion.notifyUserId);
  return (
    <ConnectionDialog title="Who to notify" onClose={onClose} body={{ notifyUserId: person }}>
      {(error, changed) => (
        <SelectField
          label="Person"
          placeholder="Choose a person…"
          hint="Every reminder notifies this person."
          error={error}
          value={person}
          onValueChange={(id) => {
            setPerson(id);
            changed();
          }}
          options={notion.people.map((item) => ({ value: item.id, label: item.name }))}
          data-autofocus
        />
      )}
    </ConnectionDialog>
  );
}

export function ForgetDialog({ onClose }: { onClose: () => void }) {
  const change = useChange('DELETE', onClose);
  return (
    <ConfirmDialog
      title="Forget the Notion key?"
      verb="Forget key"
      busy={change.busy}
      error={change.error}
      onConfirm={() => {
        void change.run();
      }}
      onClose={() => {
        if (!change.busy) onClose();
      }}
    >
      <p>Your reminders are kept, but nothing is sent until you connect again.</p>
    </ConfirmDialog>
  );
}
