import type { Fix, Level } from "@quiet-render/check";
import type { QrInfo } from "../engine/protocol";
import type { Translate } from "../i18n/catalog";
import { describeFix } from "../i18n/describe";
import { applyFix, type Editable } from "./fixes";
import messages from "./messages";
import { sharperOutput, sizeLabel } from "./output";

export interface FixAction {
  readonly key: string;
  readonly label: string;
  readonly recipe: (state: Editable) => Editable;
}

interface FixSource {
  readonly fixes: readonly Fix[];
  /** Without it, or without `info`, no export-size fix is offered. */
  readonly level?: Level;
}

/** The check's fixes as labelled one-tap recipes, plus a sharper export when the file is too coarse. */
export function fixActions(
  t: Translate,
  { fixes, level }: FixSource,
  state: Editable,
  info: QrInfo | undefined,
): FixAction[] {
  const actions: FixAction[] = [];
  // The check cannot see the export size, so the fix for a file too coarse to decode lives here.
  const sharper =
    level !== undefined &&
    level !== "green" &&
    info &&
    sharperOutput(state.output, info.widthModules);
  if (sharper) {
    actions.push({
      key: "sharper",
      label:
        sharper.unit === "px"
          ? t(messages.keys.fixSharperPx, { px: sharper.px })
          : t(messages.keys.fixSharperDpi, { dpi: sharper.dpi }),
      recipe: (current) => ({ ...current, output: sharper }),
    });
  }
  for (const fix of fixes) {
    actions.push({
      key: fix.code,
      // A bigger print is said in the unit the width is set in, like the size field beside it.
      label:
        fix.code === "enlarge_print_size"
          ? t(messages.keys.fixSize, { size: sizeLabel(t, applyFix(state, fix, info).output) })
          : describeFix(t, fix),
      recipe: (current) => applyFix(current, fix, info),
    });
  }
  return actions;
}
