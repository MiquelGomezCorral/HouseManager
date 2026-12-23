// How to set Notion up for reminders: the key, once, and what every page needs.
import type { ReactNode } from 'react';
import { Button } from '@/web/components/Button.tsx';
import { Dialog } from '@/web/components/Dialog.tsx';

const PORTAL = 'https://app.notion.com/developers/connections';

/** A name as Notion writes it on screen. */
function Label({ children }: { children: ReactNode }) {
  return <strong className="font-strong text-ink">{children}</strong>;
}

function Steps({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-strong text-ink">{title}</h3>
      <ol className="mt-1.5 grid list-decimal gap-1.5 ps-4.5">{children}</ol>
    </section>
  );
}

export function NotionSteps() {
  return (
    <div className="grid gap-4 text-small text-muted">
      <Steps title="Get the key, once">
        <li>
          Open Notion's{' '}
          <a
            href={PORTAL}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-accent underline underline-offset-2"
          >
            developer portal
          </a>{' '}
          and press <Label>New connection</Label>. You must be an owner of the workspace.
        </li>
        <li>
          Name it, choose <Label>API token</Label> as the authentication method and create it.
        </li>
        <li>
          On its <Label>Configuration</Label> tab, allow it to read, update and insert content, and to read user
          information.
        </li>
        <li>
          Copy the <Label>API token</Label> from that tab. It is the key this app asks for.
        </li>
      </Steps>
      <Steps title="For every page a reminder writes to">
        <li>
          Open the page in Notion and click <Label>•••</Label> at the top right.
        </li>
        <li>
          Choose <Label>Connections</Label> (it may be under <Label>More</Label>), then{' '}
          <Label>Add connection</Label>, and pick yours. Pages inside a shared page are shared too.
        </li>
        <li>Copy the page's link and paste it in the reminder.</li>
      </Steps>
      <p>A reminder on a page without the connection is not sent, and says “Page not shared”.</p>
    </div>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="Set up Notion"
      onClose={onClose}
      footer={
        <Button variant="primary" size="lg" onClick={onClose}>
          Close
        </Button>
      }
    >
      <NotionSteps />
    </Dialog>
  );
}
