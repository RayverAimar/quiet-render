import { fold } from "../../../lib/fold";
import { ALIASES } from "../rows/aliases";

const LINK_LIKE = /^(https?:\/\/|www\.)\S+$|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i;

// Words a header row uses beyond the form fields' own names.
const OTHER_HEADERS = [
  "numero",
  "number",
  "link",
  "enlace",
  "mesa",
  "table",
  "codigo",
  "code",
  "id",
];

const HEADER_WORDS: ReadonlySet<string> = new Set([
  ...OTHER_HEADERS,
  ...Object.entries(ALIASES).flatMap(([key, names]) => [fold(key), ...names]),
]);

const isData = (cell: string): boolean => /\d|@/.test(cell) || LINK_LIKE.test(cell.trim());

/** Whether the first record reads as column names rather than as a row of content. */
export function looksLikeHeader(records: readonly (readonly string[])[]): boolean {
  const [first, second] = records;
  if (!first || !second || records.length < 2) return false;
  if (first.some((cell) => cell.trim() === "" || isData(cell))) return false;
  if (first.some((cell) => HEADER_WORDS.has(fold(cell.trim())))) return true;
  return first.some((_, n) => isData(second[n] ?? ""));
}
