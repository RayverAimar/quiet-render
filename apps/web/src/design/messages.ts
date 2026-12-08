import { defineMessages } from "../i18n/define";

export default defineMessages("design", {
  es: {
    checkFailed: "No pudimos probar la lectura",
    risky: "Enlace peligroso",
    riskyContent: "Escanea bien, pero el enlace parece peligroso.",
    cautionContent: "Escanea bien, pero revisa el aviso del contenido.",
    fixesTitle: "Arreglos de un toque",
    fixSharperPx: "Exportar a {px}\u00a0px de ancho",
    fixSharperDpi: "Exportar a {dpi}\u00a0DPI",
    fixSize: "Agrandar a {size}",
  },
  en: {
    checkFailed: "We couldn't test the scan",
    risky: "Risky link",
    riskyContent: "It scans, but the link looks dangerous.",
    cautionContent: "It scans, but check the note on the content.",
    fixesTitle: "One-tap fixes",
    fixSharperPx: "Export it {px}\u00a0px wide",
    fixSharperDpi: "Export it at {dpi}\u00a0DPI",
    fixSize: "Enlarge to {size}",
  },
});
