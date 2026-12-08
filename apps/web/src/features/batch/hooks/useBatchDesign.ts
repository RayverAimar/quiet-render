import type { Design } from "@quiet-render/render";
import { useState } from "react";
import { commitOutsideEditor } from "../../../design/editorSession";
import type { Editable } from "../../../design/fixes";
import type { LogoAsset } from "../../../design/logoAssets";
import type { OutputSettings } from "../../../design/output";
import { DESIGN_KEY, readCurrentDesign, serializeEditor } from "../../../design/persistence";
import type { LogoImage } from "../../../engine/protocol";
import { writeStorage } from "../../../lib/store";

export interface BatchDesign {
  readonly design: Design;
  readonly output: OutputSettings;
  readonly logo: LogoImage | undefined;
}

export interface DesignHandle {
  readonly current: BatchDesign;
  /** Applies a fix to the shared design, so Create opens with it too. */
  apply(recipe: (state: Editable) => Editable): void;
}

function read(): { current: BatchDesign; asset: LogoAsset | undefined } {
  const { design, output, logo } = readCurrentDesign();
  return {
    current: { design, output, logo: logo && { uri: logo.uri, aspect: logo.aspect } },
    asset: logo,
  };
}

/** The design last used on Create; the batch follows it and changes it only through a fix. */
export function useBatchDesign(): DesignHandle {
  const [{ current, asset }, setState] = useState(read);
  const apply = (recipe: (state: Editable) => Editable) => {
    const next = recipe({ design: current.design, output: current.output });
    if (next.design === current.design && next.output === current.output) return;
    writeStorage(DESIGN_KEY, serializeEditor(next, asset));
    commitOutsideEditor(recipe);
    setState({ asset, current: { ...current, ...next } });
  };
  return { current, apply };
}
