import { largestByteCapacity } from "@quiet-render/encoder";
import { encodeOptionsFor, fallbackEcl } from "@quiet-render/render";
import { purposeOf } from "../../../design/output";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";

export interface LengthMeter {
  readonly used: number;
  readonly max: number;
  readonly tooLong: boolean;
}

// Below this share of the largest code the count is noise, not help.
const SHOW_FROM = 0.6;

/** How much of the largest code the content fills; shown only as it nears the limit. */
export function useLengthMeter(): LengthMeter | undefined {
  const { payload, qr } = useSession();
  const { design, output } = useEditor();
  if (payload === "") return undefined;
  const options = encodeOptionsFor(design, purposeOf(output));
  const max = largestByteCapacity({ ...options, ecl: fallbackEcl(design) ?? options.ecl ?? "M" });
  const used = new TextEncoder().encode(payload).length;
  const tooLong = qr.status === "too_long";
  return tooLong || used >= max * SHOW_FROM ? { used, max, tooLong } : undefined;
}
