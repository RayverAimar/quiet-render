import "./RevealedText.css";

const PLAIN = /^[\x20-\x7e]$/;

/** A host with every letter outside basic Latin marked, so a look-alike shows itself. */
export function HostName({ host }: { readonly host: string }) {
  return (
    <bdi dir="ltr">
      {Array.from(host, (char, index) =>
        PLAIN.test(char) ? (
          char
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: letters of a fixed string
          <mark key={index} className="revealed-odd">
            {char}
          </mark>
        ),
      )}
    </bdi>
  );
}
