import { useState } from "react";
import { createPortal } from "react-dom";
import { useModalHost } from "./useModalHost";

interface AnnouncementProps {
  readonly message: string | undefined;
}

/**
 * A status line only screen readers hear, read out when `message` changes. `undefined` keeps the
 * last message, so passing it while work is in progress says nothing.
 */
export function Announcement({ message }: AnnouncementProps) {
  const [said, setSaid] = useState(message ?? "");
  if (message !== undefined && message !== said) setSaid(message);
  return (
    <p role="status" className="ui-visually-hidden">
      {said}
    </p>
  );
}

/** An `Announcement` that follows the top modal dialog, which makes the rest of the page inert. */
export function PageAnnouncement({ message }: AnnouncementProps) {
  return createPortal(<Announcement message={message} />, useModalHost());
}
