// The one look of a list that opens under a field, so the dropdown and the network list match.
import { cx } from '@/web/functions/cx.ts';

/** Over the sticky top bar and a form page's footer. */
export const listLayer = 'z-30 outline-hidden';
/** As tall as the room under or over its field. It scrolls by itself. */
export const listSurface =
  'max-h-[min(20rem,var(--available-height))] overflow-y-auto overscroll-contain rounded-control border border-control-border bg-layer p-1 text-ink shadow-menu outline-hidden';
/** As wide as its field. */
export const listPanel = cx(listSurface, 'w-(--anchor-width)');
/** One grid for all entries, so their hints and check marks each start at one edge. */
export const listGrid = 'grid grid-cols-[minmax(0,1fr)_auto_1rem] content-start gap-x-2.5 outline-hidden';
export const listEntry =
  'col-span-full grid min-h-control cursor-pointer grid-cols-subgrid items-center rounded-control px-2.5 text-small font-strong outline-hidden select-none data-highlighted:bg-accent-soft data-highlighted:text-on-accent-soft';
/** A grid of square tiles instead of rows, as wide as its tiles. */
export const tileGrid = 'grid w-max gap-1 outline-hidden';
export const tileRow = 'flex gap-1';
export const tile =
  'relative grid size-10 cursor-pointer place-items-center rounded-control border border-border text-small font-strong tabular-nums outline-hidden select-none data-chosen:border-accent data-highlighted:bg-accent-soft data-highlighted:text-on-accent-soft';
