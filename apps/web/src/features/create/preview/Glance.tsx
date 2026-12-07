import type { ReactNode } from "react";
import { useT } from "../../../i18n/locale";
import { Pill } from "../../../ui";
import type { Content } from "../content/build";
import { useSession } from "../editor/session";
import { Preview } from "./Preview";
import { scanStatus } from "./status";

interface GlanceProps {
  readonly content: Content;
  /** Makes the pill open the findings. */
  readonly onOpen?: () => void;
  readonly children?: ReactNode;
}

/** The code and its verdict in one small row, for when the full preview is out of sight. */
export function Glance({ content, onOpen, children }: GlanceProps) {
  const t = useT();
  const { check, risky } = useSession();
  const status = scanStatus(t, check, risky);
  return (
    <div className="create-glance">
      <Preview content={content} compact />
      <div className="create-glance__status">
        {status && (
          <Pill tone={status.tone} {...(onOpen && { onClick: onOpen })}>
            {status.text}
          </Pill>
        )}
      </div>
      {children}
    </div>
  );
}
