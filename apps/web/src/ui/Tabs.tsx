import { type KeyboardEvent, type ReactNode, useEffect, useId, useState } from "react";
import { revealOnFocus } from "./reveal";
import "./Tabs.css";

interface Tab<T extends string> {
  readonly id: T;
  readonly label: string;
}

interface TabsProps<T extends string> {
  /** Names the tab list for assistive technology. */
  readonly label: string;
  readonly tabs: readonly Tab<T>[];
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  /** Renders the panel of the selected tab. */
  readonly children: (active: T) => ReactNode;
}

const STEP: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };

type Overflow = "none" | "start" | "end" | "both";

/** Which ends of a horizontal scroller hide content, so they can fade. */
function useOverflow(element: HTMLElement | null): Overflow {
  const [overflow, setOverflow] = useState<Overflow>("none");
  useEffect(() => {
    if (!element) return;
    const measure = () => {
      const { scrollLeft, scrollWidth, clientWidth } = element;
      const start = scrollLeft > 1;
      const end = scrollLeft + clientWidth < scrollWidth - 1;
      setOverflow(start && end ? "both" : start ? "start" : end ? "end" : "none");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [element]);
  return overflow;
}

export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onValueChange,
  children,
}: TabsProps<T>) {
  const base = useId();
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const overflow = useOverflow(list);

  function onKeyDown(event: KeyboardEvent): void {
    const current = tabs.findIndex((tab) => tab.id === value);
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else {
      const step = STEP[event.key];
      if (step === undefined) return;
      next = (current + step + tabs.length) % tabs.length;
    }
    event.preventDefault();
    const tab = tabs[next];
    if (!tab) return;
    onValueChange(tab.id);
    list?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <div className="ui-tabs">
      <div
        ref={setList}
        role="tablist"
        aria-label={label}
        className="ui-tabs__list"
        data-overflow={overflow}
      >
        {tabs.map((tab) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${base}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel`}
              tabIndex={selected ? 0 : -1}
              data-autofocus={selected || undefined}
              className="ui-tabs__tab"
              onClick={() => onValueChange(tab.id)}
              onKeyDown={onKeyDown}
              onFocus={revealOnFocus}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${value}`}
        className="ui-tabs__panel"
      >
        {children(value)}
      </div>
    </div>
  );
}
