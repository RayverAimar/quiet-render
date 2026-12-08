import type { Content } from "../../../content/build";
import type { QrView } from "../../../engine/useQr";
import type { Translate } from "../../../i18n/catalog";
import { formatList, type MessageKey } from "../../../i18n/define";
import { exporting } from "../messages/export";

/** Why there is nothing to download yet, as one code per cause the person can act on. */
export type ExportBlock =
  | { readonly code: "empty" }
  | { readonly code: "missing"; readonly fields: readonly MessageKey[] }
  | { readonly code: "invalid" }
  | { readonly code: "refused" }
  | { readonly code: "too_long" }
  | { readonly code: "failed" }
  | { readonly code: "acknowledge" }
  | { readonly code: "blocked" };

interface ExportReadiness {
  readonly content: Content;
  readonly qr: QrView["status"];
  /** A risky link the person has not acknowledged yet. */
  readonly needsAcknowledgement: boolean;
  /** The live check found that a scanner reads different content. */
  readonly blocked: boolean;
}

/** What stops a download, most fundamental first; `undefined` when a file can be made. */
export function exportBlock({
  content,
  qr,
  needsAcknowledgement,
  blocked,
}: ExportReadiness): ExportBlock | undefined {
  if (content.refused) return { code: "refused" };
  if (qr === "too_long") return { code: "too_long" };
  if (content.payload === "") {
    if (content.issues.some((issue) => !issue.code.endsWith("required")))
      return { code: "invalid" };
    if (content.missing.length > 0) {
      return { code: "missing", fields: content.missing.map((field) => field.label) };
    }
    return { code: content.incomplete ? "invalid" : "empty" };
  }
  if (qr === "failed") return { code: "failed" };
  if (needsAcknowledgement) return { code: "acknowledge" };
  if (blocked) return { code: "blocked" };
  return undefined;
}

/** The block as one sentence beside Download. */
export function blockReason(t: Translate, block: ExportBlock | undefined): string | undefined {
  if (!block) return undefined;
  switch (block.code) {
    case "empty":
      return t(exporting.keys.reasonEmpty);
    case "missing":
      return t(exporting.keys.reasonMissing, {
        fields: formatList(
          t.locale,
          block.fields.map((field) => t(field)),
        ),
      });
    case "invalid":
      return t(exporting.keys.reasonInvalid);
    case "refused":
      return t(exporting.keys.reasonRefused);
    case "too_long":
      return t(exporting.keys.reasonTooLong);
    case "failed":
      return t(exporting.keys.reasonFailed);
    case "acknowledge":
      return t(exporting.keys.acknowledgeFirst);
    case "blocked":
      return t(exporting.keys.reasonBlocked);
  }
}
