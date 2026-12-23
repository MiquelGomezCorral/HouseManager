import { PowerIcon } from '@phosphor-icons/react/Power';
import type { TabProps } from '../../app/tabs.ts';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { PageTitle } from '../../ui/PageTitle.tsx';

export function DevicesTab({ state }: TabProps) {
  return (
    <>
      <PageTitle>Devices</PageTitle>
      {state?.devices.length === 0 && (
        <EmptyState
          icon={<PowerIcon />}
          title="No devices yet"
          text="Your computers and servers will show here."
        />
      )}
    </>
  );
}
