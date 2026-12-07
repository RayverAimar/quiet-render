import { useState } from "react";

/**
 * A status line only screen readers hear, read out when `message` changes. `undefined` keeps the
 * last message, so passing it while work is in progress says nothing.
 */
export function Announcement({ message }: { readonly message: string | undefined }) {
  const [said, setSaid] = useState(message ?? "");
  if (message !== undefined && message !== said) setSaid(message);
  return (
    <p role="status" className="ui-visually-hidden">
      {said}
    </p>
  );
}
