import type { Purpose } from "@quiet-render/render";
import type { ReactNode } from "react";
import type { ExportGate } from "../../create/preview/verdict";
import type { CurrentDesign } from "../hooks/useCurrentDesign";
import type { Job } from "../hooks/useJob";

type OutputJob = Job<"zip" | "labels">;

/** What both outputs draw with, and the one job they share so only one runs at a time. */
export interface OutputPanelProps {
  /** Rows already left out by the preview. */
  readonly skipped: number;
  readonly current: CurrentDesign;
  readonly purpose: Purpose;
  readonly gate: ExportGate;
  /** The rows are about to change, so nothing may start from them yet. */
  readonly stale: boolean;
  readonly job: OutputJob;
}

export function OutputPanel({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="batch-output">
      <h3 className="batch-output__title">{title}</h3>
      {children}
    </section>
  );
}
