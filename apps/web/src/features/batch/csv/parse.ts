export interface Table {
  /** Column names: the first row's cells, or `Columna 1`-style names chosen by the caller. */
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** Parsed records and how to read them; its identity changes only when the person changes either. */
export interface Dataset {
  readonly records: readonly (readonly string[])[];
  readonly hasHeader: boolean;
}

const DELIMITERS = [",", ";", "\t"] as const;

/** Spreadsheets in Spanish locales save with `;`, so the delimiter is guessed from the first line. */
export function guessDelimiter(text: string): string {
  let firstLine = "";
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "\n" || char === "\r")) break;
    firstLine += char;
  }
  let best: string = ",";
  let bestCount = 0;
  for (const delimiter of DELIMITERS) {
    const count = firstLine.split(delimiter).length - 1;
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return best;
}

/** RFC 4180 records: quoted fields may hold the delimiter, `""` and line breaks; CRLF, LF or CR end a record. */
export function parseCsv(text: string, delimiter = guessDelimiter(text)): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const endField = () => {
    record.push(field);
    field = "";
  };
  const endRecord = () => {
    endField();
    if (record.length > 1 || record[0] !== "") records.push(record);
    record = [];
  };

  while (i < text.length) {
    const char = text[i] as string;
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else field += char;
      i++;
      continue;
    }
    if (char === '"' && field === "") quoted = true;
    else if (char === delimiter) endField();
    else if (char === "\r" || char === "\n") {
      endRecord();
      if (char === "\r" && text[i + 1] === "\n") i++;
    } else field += char;
    i++;
  }
  if (field !== "" || record.length > 0) endRecord();
  return records;
}

/** Short rows are padded so every row has a cell per column. */
export function toTable({ records, hasHeader }: Dataset, columnName: (n: number) => string): Table {
  const width = records.reduce((widest, record) => Math.max(widest, record.length), 0);
  const [first, ...rest] = records;
  const body = hasHeader ? rest : records;
  const columns = Array.from({ length: width }, (_, n) => {
    const name = hasHeader ? first?.[n]?.trim() : undefined;
    return name || columnName(n + 1);
  });
  return {
    columns,
    rows: body.map((record) => Array.from({ length: width }, (_, n) => record[n] ?? "")),
  };
}

function quote(value: string, delimiter: string): string {
  return /["\r\n]/.test(value) || value.includes(delimiter)
    ? `"${value.replaceAll('"', '""')}"`
    : value;
}

export function toCsv(records: readonly (readonly string[])[], delimiter = ","): string {
  return records
    .map((record) => record.map((value) => quote(value, delimiter)).join(delimiter))
    .join("\r\n");
}
