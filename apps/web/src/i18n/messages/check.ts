import type { FindingCode, FixCode, LabCaseId } from "@quiet-render/check";
import { defineMessages } from "../define";

export const findings = defineMessages<FindingCode>("finding", {
  es: {
    decode_failed: "Nuestro lector de prueba no pudo leerlo: probablemente ilegible.",
    decode_mismatch: "El lector leyó un contenido distinto al tuyo ({case}).",
    lab_case_failed: "Falló la prueba «{case}».",
    contrast_too_low:
      "El contraste entre {paint} y el fondo es {ratio}:1. Hace falta {min}:1 como mínimo.",
    contrast_borderline:
      "El contraste entre {paint} y el fondo es {ratio}:1. Con menos de {min}:1 puede fallar con poca luz.",
    inverted_polarity:
      "El código es más claro que el fondo. Algunos lectores no leen códigos invertidos.",
    quiet_zone_small:
      "El margen blanco es de {modules}. La norma pide {min} módulos para que la cámara encuentre el código.",
    module_scale_small:
      "Los módulos ocupan {scale} de su celda. Por debajo de {min} los lectores empiezan a fallar.",
    logo_over_budget: "El logo tapa más de lo que la corrección de errores puede recuperar.",
    logo_near_budget: "El logo usa casi todo lo que la corrección de errores puede recuperar.",
    print_module_small:
      "A ese tamaño cada módulo mide {moduleMm}\u00a0mm. Hace falta {minModuleMm}\u00a0mm: imprímelo a {minSideCm}\u00a0cm de lado o más.",
    print_size_unknown: "No pudimos calcular el tamaño mínimo de impresión para este diseño.",
    transparent_background:
      "El fondo es transparente: lo evaluamos como si se imprimiera sobre blanco.",
    advisory_decode_failed: "Un segundo lector ({decoder}) no coincidió: {result}.",
  },
  en: {
    decode_failed: "Our test scanner couldn't read it: likely unreadable.",
    decode_mismatch: "The scanner read different content from yours ({case}).",
    lab_case_failed: "The “{case}” test failed.",
    contrast_too_low:
      "Contrast between {paint} and the background is {ratio}:1. It needs at least {min}:1.",
    contrast_borderline:
      "Contrast between {paint} and the background is {ratio}:1. Under {min}:1 it may fail in low light.",
    inverted_polarity:
      "The code is lighter than the background. Some scanners don't read inverted codes.",
    quiet_zone_small:
      "The quiet zone is {modules}. The standard asks for {min} modules so cameras can find the code.",
    module_scale_small: "Modules fill {scale} of their cell. Below {min} scanners start to fail.",
    logo_over_budget: "The logo covers more than error correction can recover.",
    logo_near_budget: "The logo uses almost everything error correction can recover.",
    print_module_small:
      "At that size each module is {moduleMm}\u00a0mm. It needs {minModuleMm}\u00a0mm: print it {minSideCm}\u00a0cm wide or more.",
    print_size_unknown: "We couldn't work out the smallest print size for this design.",
    transparent_background: "The background is transparent: we test it as if printed on white.",
    advisory_decode_failed: "A second scanner ({decoder}) disagreed: {result}.",
  },
});

export const fixes = defineMessages<FixCode>("fix", {
  es: {
    increase_contrast: "Subir el contraste a {minRatio}:1",
    set_ecl_h: "Subir la corrección de errores a H",
    shrink_logo: "Reducir el logo al {maxRatio}",
    increase_quiet_zone: "Ampliar el margen a {modules} módulos",
    increase_module_scale: "Agrandar los módulos a {minScale}",
    disable_inverted: "Usar código oscuro sobre fondo claro",
    enlarge_print_size: "Imprimir a {minSideCm}\u00a0cm de lado",
  },
  en: {
    increase_contrast: "Raise contrast to {minRatio}:1",
    set_ecl_h: "Raise error correction to H",
    shrink_logo: "Shrink the logo to {maxRatio}",
    increase_quiet_zone: "Widen the quiet zone to {modules} modules",
    increase_module_scale: "Enlarge modules to {minScale}",
    disable_inverted: "Use a dark code on a light background",
    enlarge_print_size: "Print it {minSideCm}\u00a0cm wide",
  },
});

export const labCases = defineMessages<LabCaseId | "clean">("labCase", {
  es: {
    clean: "imagen limpia",
    sharp_6ppm: "foto nítida",
    grayscale_jpeg: "foto en gris, comprimida",
    tilt_small: "cámara algo inclinada",
    noise_jpeg: "foto con ruido",
    contrast_low: "poco contraste",
    low_light: "poca luz",
    glare: "reflejo de luz",
    motion: "cámara en movimiento",
    defocus: "fuera de foco",
    small_3ppm: "tamaño pequeño",
    perspective: "cámara de lado",
    phone_dim: "teléfono con poca luz",
    small_2ppm: "tamaño muy pequeño",
    harsh: "todo en contra",
  },
  en: {
    clean: "clean image",
    sharp_6ppm: "sharp photo",
    grayscale_jpeg: "gray, compressed photo",
    tilt_small: "slightly tilted camera",
    noise_jpeg: "noisy photo",
    contrast_low: "low contrast",
    low_light: "low light",
    glare: "glare",
    motion: "moving camera",
    defocus: "out of focus",
    small_3ppm: "small size",
    perspective: "camera at an angle",
    phone_dim: "phone in dim light",
    small_2ppm: "very small size",
    harsh: "everything at once",
  },
});

export const paints = defineMessages<"foreground" | "eye">("paint", {
  es: { foreground: "los módulos", eye: "los ojos" },
  en: { foreground: "the modules", eye: "the eyes" },
});

export const moduleCounts = defineMessages<"one" | "other">("moduleCount", {
  es: { one: "{count} módulo", other: "{count} módulos" },
  en: { one: "{count} module", other: "{count} modules" },
});

export const matches = defineMessages<"mismatch" | "none">("match", {
  es: { mismatch: "leyó otro contenido", none: "no leyó nada" },
  en: { mismatch: "it read different content", none: "it read nothing" },
});

export const verdicts = defineMessages("verdict", {
  es: {
    green: "Escanea bien",
    amber: "Puede fallar",
    amberDetail: "Algunos teléfonos podrían no leerlo.",
    amberLogo: "El logo tapa casi todo lo que el código puede recuperar.",
    amberContrast: "El contraste es justo: con poca luz puede fallar.",
    amberQuietZone: "El margen alrededor del código es angosto.",
    amberModules: "Los módulos son pequeños dentro de su celda.",
    amberInverted: "El código es más claro que el fondo.",
    amberLighting: "Falla con poca luz o con reflejos.",
    amberResolution: "Falla cuando la cámara lo ve pequeño.",
    amberOptics: "Falla con la cámara desenfocada o en movimiento.",
    amberGeometry: "Falla cuando la cámara lo ve de lado.",
    amberCompression: "Falla en fotos comprimidas.",
    amberPrint: "No pudimos calcular el tamaño mínimo de impresión.",
    small: "Muy pequeño",
    red: "Probablemente ilegible",
    redContrast: "Contraste bajo",
    redContrastDetail: "Con tan poco contraste, muchos teléfonos no lo leen.",
    redFaintDetail: "Probablemente ilegible: sube el contraste.",
    redLogo: "Logo muy grande",
    redLogoDetail: "Se lee, pero el logo tapa demasiado del código.",
    redRule: "No pasó la prueba",
    transparent: "Fondo transparente",
    transparentDetail: "Probado sobre blanco: úsalo sobre un fondo claro.",
    checking: "Probando la lectura…",
    labScore: "Pasó {passed} de {total} pruebas de laboratorio",
    labScoreNote: "Lo probamos con un lector independiente sobre copias degradadas de tu diseño.",
  },
  en: {
    green: "Scans well",
    amber: "May fail",
    amberDetail: "Some phones might not read it.",
    amberLogo: "The logo covers almost all the code can recover.",
    amberContrast: "Contrast is borderline: it may fail in low light.",
    amberQuietZone: "The margin around the code is narrow.",
    amberModules: "Modules are small inside their cells.",
    amberInverted: "The code is lighter than the background.",
    amberLighting: "It fails in low light or with glare.",
    amberResolution: "It fails when the camera sees it small.",
    amberOptics: "It fails with a blurry or moving camera.",
    amberGeometry: "It fails when the camera sees it at an angle.",
    amberCompression: "It fails in compressed photos.",
    amberPrint: "We couldn't work out the smallest print size.",
    small: "Too small",
    red: "Likely unreadable",
    redContrast: "Low contrast",
    redContrastDetail: "At this contrast, many phones won't read it.",
    redFaintDetail: "Likely unreadable: raise the contrast.",
    redLogo: "Logo too big",
    redLogoDetail: "It reads, but the logo covers too much of the code.",
    redRule: "Didn't pass the test",
    transparent: "Transparent background",
    transparentDetail: "Tested on white: use it on a light background.",
    checking: "Testing the scan…",
    labScore: "Passed {passed} of {total} lab tests",
    labScoreNote: "Tested with an independent reader on degraded copies of your design.",
  },
});
