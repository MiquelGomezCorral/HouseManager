// The one look of a list that opens under a field, so the dropdown and the network list match.

/** Over the sticky top bar and a form page's footer. */
export const listLayer = 'z-30 outline-hidden';
/** As wide as its field, and as tall as the room there. It scrolls by itself. */
export const listPanel =
  'w-(--anchor-width) max-h-[min(20rem,var(--available-height))] overflow-y-auto overscroll-contain rounded-control border border-control-border bg-layer p-1 text-ink shadow-menu outline-hidden';
/** One grid for all entries, so their hints and check marks each start at one edge. */
export const listGrid = 'grid grid-cols-[minmax(0,1fr)_auto_1rem] content-start gap-x-2.5 outline-hidden';
export const listEntry =
  'col-span-full grid min-h-control cursor-pointer grid-cols-subgrid items-center rounded-control px-2.5 text-small font-strong outline-hidden select-none data-highlighted:bg-accent-soft data-highlighted:text-on-accent-soft';
