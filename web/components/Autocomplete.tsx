// A text field with a list of suggestions. What is typed is the value, listed or not.
import { Autocomplete } from '@base-ui/react/autocomplete';
import { CaretDownIcon } from '@phosphor-icons/react/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/Check';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { Button } from './Button.tsx';
import { cx } from '@/web/functions/cx.ts';
import { controlClass, Field, type FieldText } from './Field.tsx';
import {
  listEntry,
  listGrid,
  listLayer,
  listPanel,
  listSurface,
  tile,
  tileGrid,
  tileRow,
} from '@/web/constants/listLook.ts';

export type Suggestion = {
  /** What picking it puts in the field, and the entry's first word. */
  value: string;
  /** At the right of the value. */
  hint?: ReactNode;
  /** The other words that find it. */
  words: string[];
  onSelect: () => void;
};

export function AutocompleteField({
  label,
  required,
  hint,
  error,
  className,
  items,
  listLabel,
  pickLabel = `Pick from the network: ${listLabel}`,
  columns,
  name,
  value,
  onValueChange,
  ...input
}: FieldText &
  Omit<ComponentProps<typeof Autocomplete.Input>, 'value' | 'className' | 'required' | 'onFocus'> & {
    placeholder: string;
    /** None leaves a plain input. */
    items: Suggestion[];
    listLabel: string;
    /** Names the button that opens the list. */
    pickLabel?: string;
    /** Draws the values alone as square tiles, this many in a row, none filtered away by typing. */
    columns?: number;
    name?: string;
    value: string;
    onValueChange: (value: string) => void;
  }) {
  const [open, setOpen] = useState(false);
  /** What was typed since the list opened: empty shows every entry. */
  const [query, setQuery] = useState('');
  const sought = columns ? '' : query.trim().toLowerCase();
  const shown = sought
    ? items.filter((item) => [item.value, ...item.words].some((word) => word.toLowerCase().includes(sought)))
    : items;
  const rows = columns
    ? Array.from({ length: Math.ceil(shown.length / columns) }, (_, at) =>
        shown.slice(at * columns, (at + 1) * columns),
      )
    : [];

  return (
    <Field label={label} required={required} hint={hint} error={error} className={className}>
      {(links) => (
        <Autocomplete.Root
          items={items}
          filteredItems={shown}
          grid={columns !== undefined}
          itemToStringValue={(item: Suggestion) => item.value}
          name={name}
          value={value}
          onValueChange={(next, details) => {
            // Typing only. A pick runs its onSelect, and Escape on a closed list keeps the text.
            if (details.reason !== 'input-change') return;
            setQuery(next);
            onValueChange(next);
          }}
          openOnInputClick
          // No match, no panel.
          open={open && shown.length > 0}
          onOpenChange={(next, details) => {
            setOpen(next);
            if (details.reason !== 'input-change') setQuery('');
          }}
        >
          <Autocomplete.InputGroup className="relative block">
            <Autocomplete.Input
              {...input}
              {...links}
              className={cx(controlClass, 'block', items.length > 0 && 'pr-10')}
              onFocus={() => {
                // A refused save focuses the field: the list would cover what it says.
                if (error) return;
                setQuery('');
                setOpen(true);
              }}
              onKeyDown={(event) => {
                // As a grid Base UI leaves a closed list shut on Up and Down.
                if (!columns || open || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
                event.preventDefault();
                setQuery('');
                setOpen(true);
              }}
            />
            {items.length > 0 && (
              <Autocomplete.Trigger
                render={<Button variant="plain" aria-label={pickLabel} icon={<CaretDownIcon />} />}
                className="absolute! inset-y-0 end-0"
              />
            )}
          </Autocomplete.InputGroup>
          <Autocomplete.Portal>
            <Autocomplete.Positioner
              align="start"
              sideOffset={4}
              collisionPadding={8}
              positionMethod="fixed"
              className={listLayer}
            >
              <Autocomplete.Popup className={columns ? listSurface : listPanel}>
                <Autocomplete.List aria-label={listLabel} className={columns ? tileGrid : listGrid}>
                  {columns
                    ? rows.map((row, at) => (
                        <Autocomplete.Row key={at} className={tileRow}>
                          {row.map((item) => {
                            const chosen = item.value === value.trim();
                            return (
                              <Autocomplete.Item
                                key={item.value}
                                value={item}
                                onClick={item.onSelect}
                                data-chosen={chosen || undefined}
                                className={tile}
                              >
                                {item.value}
                                {chosen && (
                                  <CheckIcon aria-label="Chosen" className="absolute top-0.5 right-0.5 size-3" />
                                )}
                              </Autocomplete.Item>
                            );
                          })}
                        </Autocomplete.Row>
                      ))
                    : shown.map((item, index) => (
                        // Two machines can share an address.
                        <Autocomplete.Item
                          key={`${index} ${item.value}`}
                          value={item}
                          onClick={item.onSelect}
                          className={listEntry}
                        >
                          <span className="truncate" title={item.value}>
                            {item.value}
                          </span>
                          <span className="text-meta font-normal text-muted">{item.hint}</span>
                          {item.value === value && (
                            <CheckIcon aria-label="Chosen" className="col-start-3 size-4" />
                          )}
                        </Autocomplete.Item>
                      ))}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      )}
    </Field>
  );
}
