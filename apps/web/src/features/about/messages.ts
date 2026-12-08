import { defineMessages } from "../../i18n/define";

export default defineMessages("about", {
  es: {
    lead: "Qué corre en tu dispositivo y cómo comprobarlo tú mismo.",
    summaryLocal: "Nada sale de tu dispositivo.",
    summaryTracking: "Sin rastreo: no hay cuentas ni analítica.",
    summaryOffline: "Funciona sin internet.",
    localTitle: "Tu contenido no sale de tu dispositivo",
    localBody:
      "Lo que escribes, tus logos y tus diseños se procesan en tu navegador. La app no los envía a ningún servidor ni carga nada de otros sitios: las tipografías y el lector vienen incluidos. No hay cuentas ni analítica.",
    whereTitle: "Qué corre y dónde",
    whereEncode: "Generar el código",
    whereEncodeBody:
      "En tu navegador, en un proceso aparte para que la pantalla no se trabe, con un codificador QR propio.",
    whereCheck: "Prueba de lectura",
    whereCheckBody: "En tu navegador: el lector viene dentro de la app y no necesita internet.",
    whereSaved: "Mis diseños",
    whereSavedBody:
      "En el almacenamiento de este navegador. Si borras los datos del sitio, se borran también.",
    whereShare: "Enlaces de diseño",
    whereShareBody:
      "El diseño va después del # del enlace, una parte que el navegador nunca envía al servidor. Tu contenido solo va incluido si lo activas, y la clave del WiFi nunca.",
    whereServer: "El servidor",
    whereServerBody: "Solo entrega los archivos de la app. No recibe nada de lo que haces en ella.",
    checkTitle: "Cómo funciona la prueba de lectura",
    checkBody:
      "Cada vez que cambias algo, dibujamos el código tal como se exporta y un lector independiente (zxing, no nuestro codificador) lo lee y compara byte por byte con tu contenido. Luego lo vuelve a leer sobre {total} copias degradadas:",
    checkStatic:
      "También revisamos el contraste, el margen blanco, el tamaño de los módulos y cuánto tapa el logo, y estimamos el tamaño mínimo de impresión.",
    limitsTitle: "Sus límites",
    limitsBody:
      "Las pruebas simulan cámaras y luz; tu impresora, tu papel y el teléfono de quien escanea pueden ser peores, y el tamaño mínimo es una estimación. Antes de imprimir muchos, imprime uno y escanéalo, o muéstralo en pantalla completa y pruébalo con otro teléfono. Por eso decimos «pasó N de M pruebas de laboratorio», no «garantizado».",
    offlineTitle: "Funciona sin internet",
    offlineBody: "Después de la primera visita puedes instalarla y usarla sin conexión.",
    offlineReady: "Listo: este navegador ya la guardó y funciona sin internet.",
    paymentTitle: "Sin códigos de pago",
    paymentBody:
      "Quiet Render no genera códigos QR de pago (EMV) y no muestra los que detecta. Según nuestra lectura de la Circular 0028-2026 del BCRP, en el Perú generarlos les corresponde a entidades registradas; en cualquier lugar, un código de pago copiado o rehecho se presta a estafas. Pídeselo a tu banco o billetera.",
    paymentNote: "Es nuestra interpretación, no asesoría legal.",
    verifyTitle: "Compruébalo tú",
    verifyNetwork:
      "Abre las herramientas de desarrollo del navegador, ve a la pestaña Red y usa la app: todas las solicitudes van a este mismo sitio.",
    verifyOffline:
      "Después de la primera visita, activa el modo avión: crear, probar y exportar siguen funcionando.",
    verifyPolicy:
      "La política de seguridad de la página (Content-Security-Policy) le prohíbe al navegador cargar scripts, estilos, tipografías o datos de otros sitios.",
    creditsTitle: "Créditos",
    creditNayuki: "Comparamos nuestros códigos con los suyos para comprobar que salen bien.",
    creditZxing: "El lector de la prueba de lectura.",
    creditMiniQr: "Un generador de QR en el navegador del que aprendimos.",
    creditPdf: "Exportación a PDF vectorial.",
    creditFonts: "Tipografías incluidas en la app.",
    license: "Licencia {license}",
  },
  en: {
    lead: "What runs on your device, and how to check it yourself.",
    summaryLocal: "Nothing leaves your device.",
    summaryTracking: "No tracking: no accounts, no analytics.",
    summaryOffline: "Works offline.",
    localTitle: "Your content never leaves your device",
    localBody:
      "What you type, your logos and your designs are processed in your browser. The app sends them to no server and loads nothing from other sites: fonts and scanner are bundled. There are no accounts and no analytics.",
    whereTitle: "What runs where",
    whereEncode: "Making the code",
    whereEncodeBody:
      "In your browser, in a separate process so the screen never stalls, with our own QR encoder.",
    whereCheck: "Scan check",
    whereCheckBody: "In your browser: the reader comes inside the app and needs no internet.",
    whereSaved: "My designs",
    whereSavedBody: "In this browser's storage. Clearing the site's data deletes them too.",
    whereShare: "Design links",
    whereShareBody:
      "The design goes after the # of the link, a part browsers never send to the server. Your content is included only if you turn it on, and never the WiFi password.",
    whereServer: "The server",
    whereServerBody: "It only delivers the app's files. It receives nothing of what you do in it.",
    checkTitle: "How the scan check works",
    checkBody:
      "Every time you change something, we draw the code exactly as exported and an independent decoder (zxing, not our encoder) reads it and compares it byte for byte with your content. Then it reads it again on {total} degraded copies:",
    checkStatic:
      "We also check contrast, the quiet zone, module size and how much the logo covers, and estimate the smallest print size.",
    limitsTitle: "Its limits",
    limitsBody:
      "The tests simulate cameras and light; your printer, your paper and the scanning phone can be worse, and the smallest size is an estimate. Before printing many, print one and scan it, or show it full screen and try it with another phone. That is why we say “passed N of M lab tests”, not “guaranteed”.",
    offlineTitle: "Works offline",
    offlineBody: "After the first visit you can install it and use it with no connection.",
    offlineReady: "Ready: this browser has saved it and it works offline.",
    paymentTitle: "No payment codes",
    paymentBody:
      "Quiet Render does not make payment QR codes (EMV) and does not show the ones it detects. In our reading of BCRP Circular 0028-2026, in Peru generating them is reserved to registered entities; anywhere, a copied or remade payment code invites fraud. Ask your bank or wallet for one.",
    paymentNote: "This is our interpretation, not legal advice.",
    verifyTitle: "Check it yourself",
    verifyNetwork:
      "Open your browser's developer tools, go to the Network tab and use the app: every request goes to this same site.",
    verifyOffline:
      "After the first visit, turn on airplane mode: creating, checking and exporting keep working.",
    verifyPolicy:
      "The page's security policy (Content-Security-Policy) forbids the browser from loading scripts, styles, fonts or data from other sites.",
    creditsTitle: "Credits",
    creditNayuki: "We compare our codes with theirs to check they come out right.",
    creditZxing: "The decoder behind the scan check.",
    creditMiniQr: "An in-browser QR generator we learned from.",
    creditPdf: "Vector PDF export.",
    creditFonts: "Fonts bundled with the app.",
    license: "{license} license",
  },
});
