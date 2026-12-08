import type { MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import messages from "./messages";

interface Credit {
  readonly name: string;
  readonly role: MessageKey;
  /** Absent for prior art: nothing of it ships in the app. */
  readonly license?: string;
}

const CREDITS: readonly Credit[] = [
  { name: "Project Nayuki QR Code generator", role: messages.keys.creditNayuki, license: "MIT" },
  {
    name: "zxing-cpp · zxing-wasm",
    role: messages.keys.creditZxing,
    license: "Apache 2.0 · MIT",
  },
  { name: "jsPDF · svg2pdf.js", role: messages.keys.creditPdf, license: "MIT" },
  {
    name: "Newsreader · Albert Sans · Bricolage Grotesque · Instrument Sans · DM Mono",
    role: messages.keys.creditFonts,
    license: "SIL OFL 1.1",
  },
  { name: "mini-qr", role: messages.keys.creditMiniQr },
];

export function Credits() {
  const t = useT();
  return (
    <ul className="about__credits">
      {CREDITS.map(({ name, role, license }) => (
        <li key={name} className="about__credit">
          <span className="about__credit-name">{name}</span>
          <span>{t(role)}</span>
          {license && <span className="about__meta">{t(messages.keys.license, { license })}</span>}
        </li>
      ))}
    </ul>
  );
}
