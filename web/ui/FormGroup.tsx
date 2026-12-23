import type { ReactNode } from 'react';

/** Two columns of fields, one when the @container around it is narrow. */
export const formGrid =
  'grid grid-cols-2 items-start gap-x-3.5 gap-y-2.5 @max-[25.8125rem]:grid-cols-1';

/** A titled group of fields: two columns, one when narrow. A wide field takes col-span-full. */
export function FormGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="mb-4.25 min-w-0 last-of-type:mb-0">
      <legend className="mb-2.5 w-full border-b border-border pb-1.25 text-body font-heavy">
        {legend}
      </legend>
      <div className="@container">
        <div className={formGrid}>
          {children}
        </div>
      </div>
    </fieldset>
  );
}
