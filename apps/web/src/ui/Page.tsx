import { createContext, type ReactNode, useContext, useEffect, useRef } from "react";
import { cx } from "../lib/cx";
import "./Page.css";

/** True once the person has moved between pages: each new page then takes focus. */
export const PageFocusContext = createContext(false);

interface PageProps {
  readonly title: string;
  /** One sentence about the content, never about the interface. */
  readonly lead?: ReactNode;
  readonly actions?: ReactNode;
  /** `narrow` is one readable column; `wide` uses the whole sheet. Both share the left edge. */
  readonly width?: "narrow" | "wide";
  readonly children: ReactNode;
}

export function Page({ title, lead, actions, width = "wide", children }: PageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const focusOnMount = useRef(useContext(PageFocusContext));
  // A screen reader hears the new page's title and Tab starts inside it, unless a field already took focus.
  useEffect(() => {
    const element = heading.current;
    if (!focusOnMount.current || !element) return;
    if (element.closest("main")?.contains(document.activeElement)) return;
    element.focus({ preventScroll: true });
  }, []);
  return (
    <div className={cx("ui-page", `ui-page--${width}`)}>
      <header className="ui-page__header">
        <div className="ui-page__heading">
          <h1 ref={heading} className="ui-page__title" tabIndex={-1}>
            {title}
          </h1>
          {lead && <p className="ui-page__lead">{lead}</p>}
        </div>
        {actions && <div className="ui-page__actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

interface EmptyStateProps {
  readonly title: string;
  readonly className?: string;
  readonly children?: ReactNode;
}

/** Keeps the frame of a section that has nothing to show yet. */
export function EmptyState({ title, className, children }: EmptyStateProps) {
  return (
    <div className={cx("ui-empty", className)}>
      <p className="ui-empty__title">{title}</p>
      {children && <div className="ui-empty__body">{children}</div>}
    </div>
  );
}
