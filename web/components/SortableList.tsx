// Boxes reordered by dragging a handle: with a pointer, a finger, or Space and the arrows.
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  type Modifier,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DotsSixVerticalIcon } from '@phosphor-icons/react/DotsSixVertical';
import type { ReactNode } from 'react';
import { cx } from '@/web/functions/cx.ts';

const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** The room left of each box where its handle hangs; for what lines up with the boxes. */
export const sortableGutter = 'ps-7';

function Row(props: { id: string; label: string; alone: boolean; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: props.id,
    });
  // One box cannot be moved, but its handle stays, switched off: a second box then shifts nothing.
  const handle = (
    <button
      {...(props.alone ? {} : { ...attributes, ...listeners })}
      ref={setActivatorNodeRef}
      type="button"
      disabled={props.alone}
      aria-label={`Reorder ${props.label}`}
      className="absolute end-full top-1/2 me-px flex h-control w-6 -translate-y-1/2 touch-none items-center justify-center rounded-control text-muted enabled:cursor-grab enabled:hover:text-ink enabled:active:cursor-grabbing disabled:opacity-40 max-sm:w-control"
    >
      <DotsSixVerticalIcon aria-hidden weight="bold" className="size-4.25" />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      // Translate only: a scale would distort boxes of different heights.
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // The padding is the handle's gutter. On a phone the handle also reaches into the room left of it.
      className={cx('min-w-0', sortableGutter, isDragging && 'relative z-10 *:shadow-menu')}
    >
      {props.children(handle)}
    </div>
  );
}

export function SortableList<T>(props: {
  items: T[];
  keyOf: (item: T) => string;
  /** Names the item in its handle. */
  labelOf: (item: T) => string;
  onReorder: (items: T[]) => void;
  /**
   * Draws one box. The handle hangs left of the positioned element that gets it, centred on
   * that element's height.
   */
  children: (item: T, index: number, handle: ReactNode) => ReactNode;
}) {
  const sensors = useSensors(
    // A few pixels of travel first, so a press alone lifts nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = props.items.map(props.keyOf);
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertical]}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        props.onReorder(arrayMove(props.items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {props.items.map((item, index) => (
          <Row key={ids[index]} id={ids[index]} label={props.labelOf(item)} alone={ids.length < 2}>
            {(handle) => props.children(item, index, handle)}
          </Row>
        ))}
      </SortableContext>
    </DndContext>
  );
}
