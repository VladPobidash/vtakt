import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { dropIndex, type RowBox, shownIndex } from "./drag.ts";

/** How close to the list's top or bottom edge the pointer scrolls it, and how fast (px per frame). */
const EDGE = 56;
const SPEED = 10;

interface Drag {
  from: number;
  to: number;
  dy: number;
}

interface Active {
  from: number;
  pointerId: number;
  startY: number;
  startScroll: number;
  lastY: number;
  rows: RowBox[];
  frame: number;
}

/**
 * Reorders a list by dragging a handle, with a mouse, a finger or a pen (pointer events): the
 * row follows the pointer, the rows it passes make room, the list scrolls near its edges, and
 * the move is made on release. With a keyboard the handle moves its row with ↑ and ↓.
 */
export function useDragReorder(options: {
  scroller: RefObject<HTMLElement | null>;
  count: number;
  onMove: (from: number, to: number) => void;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const active = useRef<Active | null>(null);
  const rows = useRef<(HTMLElement | null)[]>([]);
  const focusAfterMove = useRef<number | null>(null);
  const onMove = useRef(options.onMove);
  onMove.current = options.onMove;

  const show = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const update = () => {
    const state = active.current;
    if (!state) return;
    const scroll = (options.scroller.current?.scrollTop ?? 0) - state.startScroll;
    const dy = state.lastY - state.startY + scroll;
    show({ from: state.from, to: dropIndex(state.rows, state.from, dy), dy });
  };

  const autoScroll = () => {
    const state = active.current;
    const scroller = options.scroller.current;
    if (!state || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const step =
      state.lastY < box.top + EDGE ? -SPEED : state.lastY > box.bottom - EDGE ? SPEED : 0;
    if (step !== 0) {
      const before = scroller.scrollTop;
      scroller.scrollTop += step;
      if (scroller.scrollTop !== before) update();
    }
    state.frame = requestAnimationFrame(autoScroll);
  };

  const finish = (commit: boolean) => {
    const state = active.current;
    if (!state) return;
    cancelAnimationFrame(state.frame);
    active.current = null;
    const last = dragRef.current;
    show(null);
    if (commit && last && last.to !== last.from) onMove.current(last.from, last.to);
  };

  // A drag in progress when the screen goes away stops its scrolling.
  useEffect(
    () => () => {
      if (active.current) cancelAnimationFrame(active.current.frame);
    },
    [],
  );

  useEffect(() => {
    const index = focusAfterMove.current;
    if (index === null) return;
    focusAfterMove.current = null;
    rows.current[index]?.querySelector<HTMLElement>("[data-drag-handle]")?.focus();
  });

  function handleProps(index: number) {
    return {
      "data-drag-handle": "",
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || active.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const measured = rows.current
          .slice(0, options.count)
          .map((row) => row?.getBoundingClientRect())
          .map((box) => ({ top: box?.top ?? 0, height: box?.height ?? 0 }));
        active.current = {
          from: index,
          pointerId: event.pointerId,
          startY: event.clientY,
          startScroll: options.scroller.current?.scrollTop ?? 0,
          lastY: event.clientY,
          rows: measured,
          frame: requestAnimationFrame(autoScroll),
        };
        show({ from: index, to: index, dy: 0 });
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const state = active.current;
        if (!state || event.pointerId !== state.pointerId) return;
        state.lastY = event.clientY;
        update();
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        if (active.current?.pointerId === event.pointerId) finish(true);
      },
      onPointerCancel() {
        finish(false);
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        const to =
          event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : null;
        if (to === null) return;
        event.preventDefault();
        if (to < 0 || to >= options.count) return;
        focusAfterMove.current = to;
        onMove.current(index, to);
      },
    };
  }

  /** Where a row is drawn while another one is dragged. */
  function rowStyle(index: number): CSSProperties | undefined {
    if (!drag) return undefined;
    if (index === drag.from) {
      return {
        transform: `translateY(${drag.dy}px)`,
        position: "relative",
        zIndex: 10,
        transition: "none",
      };
    }
    const height = active.current?.rows[drag.from]?.height ?? 0;
    const shift = (shownIndex(index, drag.from, drag.to) - index) * height;
    return { transform: `translateY(${shift}px)`, transition: "transform 150ms ease" };
  }

  return {
    drag,
    handleProps,
    rowStyle,
    rowRef: (index: number) => (element: HTMLElement | null) => {
      rows.current[index] = element;
    },
  };
}
