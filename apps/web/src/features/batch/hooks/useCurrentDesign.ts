import type { Design } from "@quiet-render/render";
import { useState } from "react";
import type { LogoImage } from "../../../engine/protocol";
import type { OutputSettings } from "../../create/editor/output";
import { readStoredEditor } from "../../create/editor/persistence";

export interface CurrentDesign {
  readonly design: Design;
  readonly output: OutputSettings;
  readonly logo: LogoImage | undefined;
}

function read(): CurrentDesign {
  const { state, logo } = readStoredEditor();
  return {
    ...state,
    logo: logo && { uri: logo.asset.uri, aspect: logo.asset.aspect },
  };
}

/** The design last used on Create, read once: the batch follows it and never changes it. */
export function useCurrentDesign(): CurrentDesign {
  const [current] = useState(read);
  return current;
}
