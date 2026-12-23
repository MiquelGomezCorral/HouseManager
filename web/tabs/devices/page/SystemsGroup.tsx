// The systems group of the device page: one box for each system, in the order they are used.
import { PlusIcon } from '@phosphor-icons/react/Plus';
import { type RefObject, useRef } from 'react';
import type { NetworkView } from '@/server/devices-types.ts';
import { Button } from '@/web/components/Button.tsx';
import { Group } from '@/web/components/FormPage.tsx';
import { SortableList, sortableGutter } from '@/web/components/SortableList.tsx';
import { blankSystem, nameOf, type SystemDraft } from './draft.ts';
import type { FormProps } from './fields.ts';
import { SystemBox } from './SystemBox.tsx';

export function SystemsGroup(
  props: FormProps & {
    picked: (fields: string[]) => void;
    /** undefined while it loads, null when it cannot be read. */
    network: NetworkView | null | undefined;
    /** The collapsed systems, by their keys. */
    closed: string[];
    setClosed: (closed: string[]) => void;
    open: (key: string) => void;
    setSystem: (index: number, change: Partial<SystemDraft>) => void;
    /** Adds or removes systems. */
    setSystems: (systems: SystemDraft[]) => void;
    onReorder: (systems: SystemDraft[]) => void;
    /** The page's form, to move the focus in it. */
    form: RefObject<HTMLFormElement | null>;
    formId: string;
  },
) {
  const { draft, errors, set, picked, network, closed, setClosed, open, form, formId } = props;
  const { setSystem, setSystems, onReorder } = props;
  const added = useRef(0);
  const count = draft.systems.length;
  const first = draft.systems[0];

  const toggle = (key: string) => {
    if (closed.includes(key)) open(key);
    else setClosed([...closed, key]);
  };
  const remove = (system: SystemDraft) => {
    setSystems(draft.systems.filter((other) => other !== system));
    form.current!.querySelector<HTMLElement>('[data-add-system]')!.focus();
  };

  return (
    <Group
      id="systems"
      title="Systems"
      help={
        <>
          The first system is the default. Drag to reorder.
          {count > 1 && draft.off === 'ssh' && (
            <span className="block">Turning it off over SSH needs an SSH user on one of them.</span>
          )}
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <SortableList items={draft.systems} keyOf={(each) => each.key} labelOf={nameOf} onReorder={onReorder}>
          {(system, index, handle) => (
            <SystemBox
              draft={draft}
              errors={errors}
              set={set}
              system={system}
              index={index}
              handle={handle}
              shown={!closed.includes(system.key)}
              onToggle={() => toggle(system.key)}
              onRemove={() => remove(system)}
              setSystem={setSystem}
              picked={picked}
              network={network}
              formId={formId}
            />
          )}
        </SortableList>
        {/* In line with the boxes above it. */}
        <div className={sortableGutter}>
          <Button
            data-add-system
            variant="ghost"
            icon={<PlusIcon />}
            className="min-h-12 w-full border-dashed border-control-border!"
            onClick={() => {
              const os = first.os === 'linux' ? 'windows' : 'linux';
              setSystems([...draft.systems, blankSystem(`added-${++added.current}`, os)]);
              // On to the new system's first field.
              form.current!.querySelector<HTMLElement>(`[name="label ${count}"]`)?.focus();
            }}
          >
            Add another system
          </Button>
        </div>
      </div>
    </Group>
  );
}
