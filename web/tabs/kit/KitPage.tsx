// Every shared component in every state, with made-up data. UI checks inspect this page.
import { PageTitle } from '../../ui/PageTitle.tsx';
import { Controls } from './Controls.tsx';
import { DeviceExamples } from './DeviceExamples.tsx';
import { ExampleDialogs } from './ExampleDialogs.tsx';
import { ExampleRows } from './ExampleRows.tsx';
import { Fields } from './Fields.tsx';

export function KitPage() {
  return (
    <>
      <PageTitle>Kit</PageTitle>
      <p className="-mt-2 mb-4 text-small text-muted">
        Every shared component in its states. All data here is made up.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <DeviceExamples />
        <ExampleRows />
        <ExampleDialogs />
        <Controls />
        <Fields />
      </div>
    </>
  );
}
