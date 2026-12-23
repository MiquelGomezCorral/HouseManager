import { BellIcon } from '@phosphor-icons/react/Bell';
import type { TabProps } from '../../app/tabs.ts';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';

export function RemindersTab({ state }: TabProps) {
  return (
    <>
      <PageTitle>Reminders</PageTitle>
      {state?.reminders.length === 0 && (
        <EmptyState
          icon={<BellIcon />}
          title="No reminders yet"
          text="Your Notion reminders will show here."
        />
      )}
    </>
  );
}
