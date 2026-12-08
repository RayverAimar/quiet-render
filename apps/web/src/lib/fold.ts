/** Text as compared, not shown: without accents or case, so "Teléfono" matches "telefono". */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
