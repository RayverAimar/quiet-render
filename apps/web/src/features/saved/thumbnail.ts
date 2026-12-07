import type { Design } from "@quiet-render/render";
import { engine } from "../../engine/clients";
import type { LogoImage } from "../../engine/protocol";

// Designs hold no content, so every thumbnail shows the same sample.
const SAMPLE = "QUIET RENDER";

export async function renderThumbnail(
  design: Design,
  logo: LogoImage | undefined,
): Promise<string> {
  const result = await engine.call({
    text: SAMPLE,
    design,
    purpose: "screen",
    ...(logo && { logo }),
  });
  return result.ok ? result.svg : "";
}
