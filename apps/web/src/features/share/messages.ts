import { defineMessages } from "../../i18n/define";

export default defineMessages("share", {
  es: {
    openLead: "Este enlace trae un diseño y también un contenido. Revísalo antes de abrirlo.",
    reading: "Leyendo el enlace…",
    contentHeading: "Contenido del enlace",
    contentType: "Tipo: {type}",
    previewAlt: "Vista previa del código con el contenido del enlace",
    keepNote:
      "Abrirlo con el contenido lo guarda en este dispositivo. Puedes desactivarlo en Crear, en «Recordar mi contenido en este dispositivo».",
    noSecrets: "La contraseña nunca viaja en el enlace: escríbela tú en Crear.",
    refusedNote: "El contenido de este enlace es un pago, y aquí no se crean códigos de pago.",
    blockedNote: "Este contenido no se puede abrir. Puedes abrir solo el diseño.",
    designOnly: "Abrir solo el diseño",
    withContent: "Abrir con el contenido",
    opened: "Diseño cargado desde el enlace.",
    openedNoLogo:
      "Diseño cargado desde el enlace. El logo no venía incluido: sube el tuyo en Logo.",
    openedSaved: "Diseño abierto desde Mis diseños.",
    undo: "Deshacer",
    dismiss: "Cerrar aviso",
    failedInvalid: "Este enlace no tiene un diseño que se pueda abrir.",
    failedLarge: "Este enlace es demasiado grande para abrirlo.",
    failedMalformed: "Este enlace está incompleto o dañado.",
    shareTitle: "Compartir diseño",
    shareLead:
      "El enlace lleva el estilo. Todo va dentro del enlace, sin pasar por ningún servidor.",
    includeContent: "Incluir el contenido",
    includeContentHint: "Las contraseñas de WiFi nunca se incluyen.",
    includeContentOff:
      "Activa «Recordar mi contenido en este dispositivo» en Crear para poder incluirlo.",
    includeContentInvalid:
      "El contenido abierto en Crear no se puede incluir: está incompleto o no está permitido.",
    contentWarning: "Quien tenga el enlace verá tu contenido.",
    includeLogo: "Incluir el logo: alarga el enlace",
    includeLogoHint:
      "Una versión de {size}\u00a0px, de {kb}\u00a0KB. Quien lo abra puede subir la suya.",
    includeLogoLength:
      "+{chars} caracteres en el enlace, con una versión de {size}\u00a0px. Quien lo abra puede subir la suya.",
    includeLogoTooBig: "El logo no cabe en 4 KB, así que el enlace no lo incluye.",
    noLogoNote: "El enlace no incluye el logo; quien lo abra puede subir el suyo.",
    longLink:
      "El enlace tiene {count} caracteres. Algunas apps cortan los enlaces largos: quita el logo o el contenido, o compártelo como archivo.",
    linkLabel: "Enlace del diseño",
    styleOnly: "El enlace no incluye tu contenido, solo el estilo.",
    copy: "Copiar enlace del diseño",
  },
  en: {
    openLead: "This link carries a design and some content too. Check it before opening it.",
    reading: "Reading the link…",
    contentHeading: "Content in the link",
    contentType: "Type: {type}",
    previewAlt: "Preview of the code with the link's content",
    keepNote:
      "Opening it with the content keeps it on this device. You can turn that off in Create, under “Remember my content on this device”.",
    noSecrets: "The password never travels in the link: type it in yourself in Create.",
    refusedNote: "This link's content is a payment, and payment codes aren't made here.",
    blockedNote: "This content can't be opened. You can open the design only.",
    designOnly: "Open the design only",
    withContent: "Open with the content",
    opened: "Design loaded from link.",
    openedNoLogo: "Design loaded from link. The logo wasn't included: upload yours under Logo.",
    openedSaved: "Design opened from My designs.",
    undo: "Undo",
    dismiss: "Dismiss",
    failedInvalid: "This link doesn't hold a design that can be opened.",
    failedLarge: "This link is too large to open.",
    failedMalformed: "This link is incomplete or damaged.",
    shareTitle: "Share design",
    shareLead: "The link carries the style. Everything travels inside the link, through no server.",
    includeContent: "Include the content",
    includeContentHint: "WiFi passwords are never included.",
    includeContentOff: "Turn on “Remember my content on this device” in Create to include it.",
    includeContentInvalid:
      "The content open in Create can't be included: it's incomplete or not allowed.",
    contentWarning: "Anyone with the link will see your content.",
    includeLogo: "Include the logo: makes the link longer",
    includeLogoHint:
      "A {size}\u00a0px version, {kb}\u00a0KB. Whoever opens it can upload their own.",
    includeLogoLength:
      "+{chars} characters in the link, with a {size}\u00a0px version. Whoever opens it can upload their own.",
    includeLogoTooBig: "The logo doesn't fit in 4 KB, so the link leaves it out.",
    noLogoNote: "The link leaves the logo out; whoever opens it can upload their own.",
    longLink:
      "The link is {count} characters long. Some apps cut long links: leave out the logo or the content, or share it as a file.",
    linkLabel: "Design link",
    styleOnly: "The link contains only the style, not your content.",
    copy: "Copy design link",
  },
});
