// Rows shaped like the reminder rows, built from kit parts.
import { type ComponentProps, useState } from 'react';
import { Banner } from '../../ui/Banner.tsx';
import { Button } from '../../ui/Button.tsx';
import { InfoLine } from '../../ui/InfoLine.tsx';
import { List, ListSkeleton } from '../../ui/List.tsx';
import { ReminderRow } from '../reminders/ReminderRow.tsx';

/** The tab's reminder row with its switch working on local state. */
function ExampleReminder({
  enabled = true,
  page,
  ...row
}: Omit<ComponentProps<typeof ReminderRow>, 'enabled' | 'onToggle' | 'page'> & {
  enabled?: boolean;
  page: string;
}) {
  const [on, setOn] = useState(enabled);
  return <ReminderRow {...row} page={{ title: page, url: 'https://www.notion.so/' }} enabled={on} onToggle={setOn} />;
}

export function ExampleRows() {
  const [managed, setManaged] = useState('');
  return (
    <>
      <section aria-labelledby="kit-reminders">
        <h2 id="kit-reminders" className="mb-2 text-body font-heavy">Reminder rows</h2>
        <div className="mb-2 grid gap-2">
          <InfoLine
            actions={
              <Button variant="ghost" onClick={() => setManaged('Change key')}>
                Change key
              </Button>
            }
          >
            Connected to Notion as My workspace · reminders notify Alex Doe
          </InfoLine>
          <Banner action={{ label: 'Connect', onClick: () => setManaged('Connect') }}>
            Not connected. Reminders are not sent.
          </Banner>
        </div>
        <List label="Example reminders">
          <ExampleReminder
            name="Water the fern"
            schedule="Mon and Thu at 09:00"
            page="Fern"
            status="sent"
            when="Mon 09:00"
            onManage={() => setManaged('Water the fern')}
          />
          <ExampleReminder
            name="Descale the kettle"
            schedule="Every 3 days at 09:00"
            page="Kitchen"
            status="sent"
            when="2 days ago"
            onManage={() => setManaged('Descale the kettle')}
          />
          <ExampleReminder
            name="Test the smoke alarm"
            schedule="Monthly, day 1 at 10:00"
            page="House things"
            enabled={false}
            status="failed"
            when="1 Dec 10:00"
            notice={{
              text: 'Page not shared.',
              action: { label: 'Open page', href: 'https://www.notion.so/' },
            }}
            onManage={() => setManaged('Test the smoke alarm')}
          />
          <ExampleReminder
            name="Clean the air filter"
            schedule="Monthly, day 15 at 09:00"
            page="House things"
            status="unsent"
            onManage={() => setManaged('Clean the air filter')}
          />
          <ExampleReminder
            name="Check the mailbox"
            schedule="Fri at 18:00"
            page="House things"
            status="unknown"
            when="Fri 18:00"
            onManage={() => setManaged('Check the mailbox')}
          />
          <ExampleReminder
            name="Take out the recycling"
            schedule="Tue at 19:00"
            page="House things"
            status="sending"
            when="Tue 19:00"
            onManage={() => setManaged('Take out the recycling')}
          />
          <ExampleReminder
            name="Change the water filter under the kitchen sink before the guests arrive"
            schedule="Every 90 days at 18:30"
            page="A page with a very long title that must be cut"
            status="sent"
            when="Yesterday"
            onManage={() => setManaged('the water filter')}
          />
        </List>
        <p className="mt-3 mb-2 text-small text-muted">While the list loads:</p>
        <ListSkeleton label="Loading example reminders…" />
        <p aria-live="polite" className="mt-1 min-h-[1lh] text-meta text-muted">
          {managed && `Chosen: ${managed}`}
        </p>
      </section>
    </>
  );
}
