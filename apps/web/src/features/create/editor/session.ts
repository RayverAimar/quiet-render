import { createContext, useContext } from "react";
import type { QrView } from "../../../engine/useQr";
import type { ScanCheck } from "../../../engine/useScanCheck";

/** What the editor is rendering right now, for the panels that reason about it. */
export interface Session {
  /** The payload being encoded; empty while there is no valid content. */
  readonly payload: string;
  readonly qr: QrView;
  readonly check: ScanCheck;
  /** The content has a danger-level warning, which rules out the green verdict. */
  readonly risky: boolean;
  /** Text alternative for the rendered code: its type and name, never the raw payload. */
  readonly alt: string;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionContext");
  return session;
}
