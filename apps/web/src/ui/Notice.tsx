import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import "./Notice.css";

export type NoticeTone = "info" | "caution" | "danger";

const ICONS: Readonly<Record<NoticeTone, IconName>> = {
  info: "info",
  caution: "alert-triangle",
  danger: "x-circle",
};

/** One line of feedback beside the thing it is about: a warning, a finding, a note. */
export function Notice({
  tone,
  children,
}: {
  readonly tone: NoticeTone;
  readonly children: ReactNode;
}) {
  return (
    <p className={`ui-notice ui-notice--${tone}`}>
      <Icon name={ICONS[tone]} size={16} className="ui-notice__icon" />
      <span>{children}</span>
    </p>
  );
}

/** Notices about the same subject, as a list. */
export function NoticeList({ children }: { readonly children: ReactNode }) {
  return <ul className="ui-notice-list">{children}</ul>;
}
