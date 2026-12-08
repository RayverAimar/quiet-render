import {
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cx } from "../lib/cx";
import { PHONE, useMediaQuery } from "../lib/useMediaQuery";
import { Icon } from "./Icon";
import { filterOptions, isTypeaheadKey, moveActive, searchKey } from "./listboxKeys";
import { useAnchoredPopup } from "./useAnchoredPopup";
import { useDismiss } from "./useDismiss";
import { useTypeahead } from "./useTypeahead";
import "./Listbox.css";

export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
  /** One line on what the choice does, shown under its label. */
  readonly hint?: string;
}

type TriggerAttributes = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "role" | "onClick" | "onKeyDown" | "onBlur" | "children" | "className"
>;

/** The words for a list long enough to filter: the field's name, and what shows with no match. */
export interface ListSearch {
  readonly label: string;
  readonly empty: string;
}

interface ListboxButtonProps<T extends string> extends TriggerAttributes {
  readonly options: readonly Option<T>[];
  /** `undefined` when none of the options is the current choice. */
  readonly value: T | undefined;
  readonly onValueChange: (value: T) => void;
  /** Names the list, and titles it where it opens as a sheet. */
  readonly listLabel: string;
  readonly className: string;
  /** The face of the closed control. */
  readonly children: ReactNode;
  /** Puts a filter field at the top of the list, which then takes the keyboard. */
  readonly search?: ListSearch | undefined;
}

/**
 * A select-only combobox: focus stays on the button and `aria-activedescendant` names the active
 * option. The list lives in the top layer (over a modal sheet too), beside the button or as a sheet
 * on a phone. With `search`, a filter field at its top takes the focus and the list keys.
 */
export function ListboxButton<T extends string>({
  options,
  value,
  onValueChange,
  listLabel,
  className,
  children,
  disabled,
  search,
  ...rest
}: ListboxButtonProps<T>) {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const filter = useRef<HTMLInputElement>(null);
  const asSheet = useMediaQuery(PHONE);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const labels = options.map((option) => option.label);
  const typeahead = useTypeahead(labels);
  // The click that a released Space sends after the keydown already acted on it.
  const spaceHandled = useRef(false);
  const selected = options.findIndex((option) => option.value === value);
  const shown = search ? filterOptions(labels, query) : options.map((_, index) => index);
  const optionId = (index: number) => `${listId}-${index}`;
  const activeIndex = shown[active];
  const activeId = open && activeIndex !== undefined ? optionId(activeIndex) : undefined;

  function show(at = Math.max(0, selected), seed = ""): void {
    setQuery(seed);
    setActive(seed ? 0 : at);
    setOpen(true);
  }

  function close(): void {
    setOpen(false);
    if (filter.current && document.activeElement === filter.current) trigger.current?.focus();
  }

  function choose(position: number): void {
    const option = options[shown[position] ?? -1];
    close();
    if (option && option.value !== value) onValueChange(option.value);
  }

  useAnchoredPopup({
    popup: popover,
    anchor: trigger,
    open,
    asSheet,
    onShown: () => filter.current?.focus(),
    contentKey: query,
  });

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  useDismiss(open, [trigger, popover], () => setOpen(false));

  function onTypeahead(event: KeyboardEvent): boolean {
    const typed = typeahead(event, open ? active : Math.max(0, selected));
    if (!typed) return false;
    const { found } = typed;
    if (found !== undefined) show(found);
    else if (!open) show();
    return true;
  }

  function onSearchKeyDown(event: KeyboardEvent): void {
    const action = searchKey(event.key, active, shown.length);
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (!action) return;
    event.preventDefault();
    if (action.kind === "move") setActive(action.to);
    else if (action.kind === "choose") choose(active);
    else {
      // Stops a surrounding dialog from closing along with the list.
      event.stopPropagation();
      close();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    const { key } = event;
    if (search && !open) {
      const modified = event.ctrlKey || event.metaKey || event.altKey;
      if (isTypeaheadKey(key, modified)) {
        event.preventDefault();
        show(undefined, key);
        return;
      }
    }
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        spaceHandled.current = key === " ";
        show();
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        show(key === "Home" ? 0 : options.length - 1);
      } else if (onTypeahead(event)) event.preventDefault();
      return;
    }
    if (key === "Escape") {
      // Stops a surrounding dialog from closing along with the list.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (key === "Enter" || key === " " || (key === "ArrowUp" && event.altKey)) {
      event.preventDefault();
      spaceHandled.current = key === " ";
      choose(active);
      return;
    }
    if (key === "Tab") {
      choose(active);
      return;
    }
    const next = moveActive(key, active, shown.length);
    if (next !== undefined) {
      event.preventDefault();
      setActive(next);
      return;
    }
    if (onTypeahead(event)) event.preventDefault();
  }

  return (
    <>
      <button
        {...rest}
        ref={trigger}
        type="button"
        role="combobox"
        className={className}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={search ? undefined : activeId}
        onPointerDown={(event) => {
          // Keeps focus in the filter, so this click closes the list instead of reopening it.
          if (open && search) event.preventDefault();
        }}
        onClick={() => {
          if (spaceHandled.current) {
            spaceHandled.current = false;
            return;
          }
          if (open) close();
          else show();
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!popover.current?.contains(event.relatedTarget)) setOpen(false);
        }}
      >
        {children}
      </button>
      <div
        ref={popover}
        popover="manual"
        className={cx("ui-listbox", search && "ui-listbox--search", asSheet && "ui-listbox--sheet")}
      >
        {asSheet && (
          <p className="ui-listbox__title" aria-hidden="true">
            {listLabel}
          </p>
        )}
        {search && open && (
          <div className="ui-listbox__search">
            <Icon name="search" size={18} className="ui-listbox__search-icon" />
            <input
              ref={filter}
              type="search"
              role="combobox"
              className="ui-input ui-listbox__filter"
              aria-label={search.label}
              placeholder={search.label}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={activeId}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onSearchKeyDown}
              onBlur={(event) => {
                const to = event.relatedTarget;
                if (to !== trigger.current && !popover.current?.contains(to)) setOpen(false);
              }}
            />
          </div>
        )}
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="ui-listbox__list"
        >
          {shown.map((index, position) => {
            const option = options[index];
            if (!option) return null;
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the combobox owns the keyboard (aria-activedescendant)
              <div
                key={option.value}
                tabIndex={-1}
                id={optionId(index)}
                role="option"
                aria-selected={index === selected}
                className={cx(
                  "ui-listbox__option",
                  position === active && "ui-listbox__option--active",
                )}
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => setActive(position)}
                onClick={() => choose(position)}
              >
                <span className="ui-listbox__text">
                  <span>{option.label}</span>
                  {option.hint && <small className="ui-listbox__hint">{option.hint}</small>}
                </span>
                <Icon name="check" size={18} className="ui-listbox__check" />
              </div>
            );
          })}
          {search && shown.length === 0 && (
            <p className="ui-listbox__empty" role="status">
              {search.empty}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
