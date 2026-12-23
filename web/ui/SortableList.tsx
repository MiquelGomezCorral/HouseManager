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
import { cx } from './cx.ts';

const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });
/** The handle's room, kept when there is no handle so the box's header starts at one x. */
const handleRoom = 'h-control w-6 shrink-0 max-sm:w-control';

function Row(props: { id: string; label: string; alone: boolean; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: props.id,
  });
  const handle = props.alone ? (
    <span aria-hidden className={handleRoom} />
  ) : (
    <button
      {...attributes}
      {...listeners}
      ref={setActivatorNodeRef}
      type="button"
      aria-label={`Reorder ${props.label}`}
      className={cx(
        handleRoom,
        'flex cursor-grab touch-none items-center justify-center rounded-control text-muted hover:text-ink active:cursor-grabbing',
      )}
    >
      <DotsSixVerticalIcon aria-hidden weight="bold" className="size-4.25" />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      // Translate only: a scale would distort boxes of different heights.
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx('min-w-0', isDragging && 'relative z-10 *:shadow-menu')}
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
  /** Draws one box, with the handle where it belongs. */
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
