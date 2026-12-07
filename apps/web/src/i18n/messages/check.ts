import type { FindingCode, FixCode, LabCaseId } from "@quiet-render/check";
import { defineMessages } from "../define";

export const findings = defineMessages<FindingCode>("finding", {
  es: {
    decode_failed: "Un lector real no pudo leer este diseño.",
    decode_mismatch: "El lector leyó un contenido distinto al tuyo ({case}).",
    lab_case_failed: "Falló la prueba «{case}».",
    contrast_too_low:
      "El contraste entre {paint} y el fondo es {ratio}:1. Hace falta {min}:1 como mínimo.",
    contrast_borderline:
      "El contraste entre {paint} y el fondo es {ratio}:1. Con menos de {min}:1 puede fallar con poca luz.",
    inverted_polarity:
      "El código es más claro que el fondo. Algunos lectores no leen códigos invertidos.",
    quiet_zone_small:
      "El margen blanco es de {modules} módulos. La norma pide {min} para que la cámara encuentre el código.",
    module_scale_small:
      "Los módulos ocupan {scale} de su celda. Por debajo de {min} los lectores empiezan a fallar.",
    logo_over_budget: "El logo tapa más de lo que la corrección de errores puede recuperar.",
    logo_near_budget: "El logo usa casi todo lo que la corrección de errores puede recuperar.",
    print_module_small:
      "A ese tamaño cada módulo mide {moduleMm} mm. Hace falta {minModuleMm} mm: imprímelo a {minSideCm} cm de lado o más.",
    print_size_unknown: "No pudimos calcular el tamaño mínimo de impresión para este diseño.",
    transparent_background:
      "El fondo es transparente: lo evaluamos como si se imprimiera sobre blanco.",
    advisory_decode_failed: "Un segundo lector ({decoder}) no coincidió: {result}.",
  },
  en: {
    decode_failed: "A real scanner could not read this design.",
    decode_mismatch: "The scanner read different content from yours ({case}).",
    lab_case_failed: "The “{case}” test failed.",
    contrast_too_low:
      "Contrast between {paint} and the background is {ratio}:1. It needs at least {min}:1.",
    contrast_borderline:
      "Contrast between {paint} and the background is {ratio}:1. Under {min}:1 it may fail in low light.",
    inverted_polarity:
      "The code is lighter than the background. Some scanners don't read inverted codes.",
    quiet_zone_small:
      "The quiet zone is {modules} modules. The standard asks for {min} so cameras can find the code.",
    module_scale_small: "Modules fill {scale} of their cell. Below {min} scanners start to fail.",
    logo_over_budget: "The logo covers more than error correction can recover.",
    logo_near_budget: "The logo uses almost everything error correction can recover.",
    print_module_small:
      "At that size each module is {moduleMm} mm. It needs {minModuleMm} mm: print it {minSideCm} cm wide or more.",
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
    enlarge_print_size: "Imprimir a {minSideCm} cm de lado",
  },
  en: {
    increase_contrast: "Raise contrast to {minRatio}:1",
    set_ecl_h: "Raise error correction to H",
    shrink_logo: "Shrink the logo to {maxRatio}",
    increase_quiet_zone: "Widen the quiet zone to {modules} modules",
    increase_module_scale: "Enlarge modules to {minScale}",
    disable_inverted: "Use a dark code on a light background",
    enlarge_print_size: "Print it {minSideCm} cm wide",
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

export const matches = defineMessages<"mismatch" | "none">("match", {
  es: { mismatch: "leyó otro contenido", none: "no leyó nada" },
  en: { mismatch: "it read different content", none: "it read nothing" },
});

export const verdicts = defineMessages("verdict", {
  es: {
    green: "Escanea bien",
    amber: "Puede fallar",
    amberDetail: "Puede fallar con poca luz o en tamaño pequeño.",
    red: "No se puede leer",
    redContrast: "Contraste bajo",
    redContrastDetail: "Se lee, pero le falta contraste para imprimir.",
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
    amberDetail: "May fail in low light or at small sizes.",
    red: "Can't be read",
    redContrast: "Low contrast",
    redContrastDetail: "It reads, but lacks the contrast to print.",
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
