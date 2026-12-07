import { useT } from "../../i18n/locale";
import { revealHidden } from "./analyze";
import messages from "./messages";
import "./RevealedText.css";

/** Text with hidden and direction-changing characters shown as markers, so they can't disguise it. */
export function RevealedText({ text }: { readonly text: string }) {
  const t = useT();
  return (
    <bdi dir="ltr">
      {revealHidden(text).map((piece) =>
        "codePoint" in piece ? (
          <mark
            key={piece.at}
            className="revealed-hidden"
            title={t(messages.keys.hiddenMarker, { codePoint: piece.codePoint })}
          >
            {piece.codePoint}
          </mark>
        ) : (
          <span key={piece.at}>{piece.text}</span>
        ),
      )}
    </bdi>
  );
}
