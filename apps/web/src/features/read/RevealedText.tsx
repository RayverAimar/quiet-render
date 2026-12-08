import { splitInvisible } from "@quiet-render/payloads";
import { useT } from "../../i18n/locale";
import type { Secret } from "./analyze";
import messages from "./messages";
import "./RevealedText.css";

interface RevealedTextProps {
  readonly text: string;
  /** Shown as dots until `showSecret`. */
  readonly secret?: Secret | undefined;
  readonly showSecret?: boolean;
}

/** Text with hidden and direction-changing characters shown as markers, so they can't disguise it. */
export function RevealedText({ text, secret, showSecret = false }: RevealedTextProps) {
  const t = useT();
  const masked = secret && !showSecret ? secret : undefined;
  const before = masked ? text.slice(0, masked.at) : text;
  const after = masked ? text.slice(masked.at + masked.length) : "";
  const pieces = (part: string, offset: number) =>
    splitInvisible(part).map((piece) =>
      "codePoint" in piece ? (
        <mark
          key={offset + piece.at}
          className="revealed-hidden"
          title={t(messages.keys.hiddenMarker, { codePoint: piece.codePoint })}
        >
          {piece.codePoint}
        </mark>
      ) : (
        <span key={offset + piece.at}>{piece.text}</span>
      ),
    );
  return (
    <bdi dir="ltr">
      {pieces(before, 0)}
      {masked && (
        <span className="revealed-secret" role="img" aria-label={t(messages.keys.secretMask)}>
          {"•".repeat(8)}
        </span>
      )}
      {masked && pieces(after, masked.at + masked.length)}
    </bdi>
  );
}
