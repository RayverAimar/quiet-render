import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "../lib/cx";
import { Icon, type IconName } from "./Icon";
import "./Menu.css";
import { type Placement, place, visibleBounds } from "./placement";

export interface MenuItem<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly icon?: IconName;
  /** Marks an action that destroys something. */
  readonly danger?: boolean;
}

interface MenuProps<T extends string> {
  /** Names the trigger, which shows only an icon. */
  readonly label: string;
  readonly icon?: IconName;
  readonly items: readonly MenuItem<T>[];
  readonly onSelect: (id: T) => void;
  /** Where the list prefers to open; it flips when only the other side has room. */
  readonly side?: "top" | "bottom";
  /** `ghost` sits among icon buttons. */
  readonly variant?: "primary" | "secondary" | "ghost";
  readonly disabled?: boolean;
}

const STEP: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };
const EDGE: Readonly<Record<string, number>> = { Home: 0, End: -1 };

/** A button that opens a short list of actions, anchored to its end edge and kept on screen. */
export function Menu<T extends string>({
  label,
  icon = "chevron-down",
  items,
  onSelect,
  side = "bottom",
  variant = "secondary",
  disabled = false,
}: MenuProps<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [placement, setPlacement] = useState<Placement>({ side, shift: 0 });

  useLayoutEffect(() => {
    if (!open || !trigger.current || !list.current) return;
    const { offsetWidth, offsetHeight } = list.current;
    const anchor = trigger.current.getBoundingClientRect();
    setPlacement(place(anchor, offsetWidth, offsetHeight, side, visibleBounds()));
  }, [open, side]);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    addEventListener("pointerdown", onPointerDown);
    return () => removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(): void {
    setOpen(false);
    trigger.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return;
    }
    const step = STEP[event.key];
    const edge = EDGE[event.key];
    if (step === undefined && edge === undefined) return;
    event.preventDefault();
    const entries = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const current = entries.indexOf(document.activeElement as HTMLElement);
    const next = step === undefined ? edge : current + step;
    entries.at((next ?? 0) % entries.length)?.focus();
  }

  return (
    <div ref={root} className="ui-menu">
      <button
        ref={trigger}
        type="button"
        className={cx("ui-menu__trigger", `ui-menu__trigger--${variant}`)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name={icon} size={18} />
      </button>
      {open && (
        <div
          ref={list}
          id={listId}
          role="menu"
          aria-label={label}
          className={cx("ui-menu__list", `ui-menu__list--${placement.side}`)}
          style={{ translate: `${placement.shift}px 0` }}
          onKeyDown={onKeyDown}
          onBlur={(event) => {
            // Tab leaves the menu and closes it; a null target is a click, handled on pointerdown.
            const next = event.relatedTarget;
            if (next && !root.current?.contains(next)) setOpen(false);
          }}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={cx("ui-menu__item", item.danger && "ui-menu__item--danger")}
              onClick={() => {
                close();
                onSelect(item.id);
              }}
            >
              {item.icon && <Icon name={item.icon} size={18} />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
