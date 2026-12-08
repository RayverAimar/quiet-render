import type { Translate } from "../../../i18n/catalog";
import { defineMessages, type MessageKey } from "../../../i18n/define";

const names = defineMessages("createSwatch", {
  es: {
    black: "Negro",
    teal: "Azul petróleo",
    navy: "Azul marino",
    forest: "Verde bosque",
    wine: "Vino",
    brown: "Marrón",
    white: "Blanco",
    lightGray: "Gris claro",
    paleMint: "Verde agua claro",
    paleBlue: "Celeste claro",
  },
  en: {
    black: "Black",
    teal: "Teal",
    navy: "Navy",
    forest: "Forest green",
    wine: "Wine",
    brown: "Brown",
    white: "White",
    lightGray: "Light gray",
    paleMint: "Pale mint",
    paleBlue: "Pale blue",
  },
});

const { keys } = names;

// Dark enough to scan on white: ink, the brand teal, and a few calm hues.
export const SUGGESTED_PAINTS = {
  "#000000": keys.black,
  "#1d6a64": keys.teal,
  "#1f3a5f": keys.navy,
  "#2f5d3a": keys.forest,
  "#6b2737": keys.wine,
  "#4a3f35": keys.brown,
} as const;

export const SUGGESTED_BACKGROUNDS = {
  "#ffffff": keys.white,
  "#f3f4f6": keys.lightGray,
  "#e6f0ee": keys.paleMint,
  "#eaeef5": keys.paleBlue,
} as const;

/** "Teal (#1d6a64)" for each suggested colour, in the person's language. */
export function swatchNames(
  t: Translate,
  colors: Readonly<Record<string, MessageKey>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(colors).map(([hex, key]) => [hex, `${t(key)} (${hex})`]),
  );
}
