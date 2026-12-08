import { useCallback, useRef, useState } from "react";
import { isCsvFile } from "../csv/source";
import { csvParser } from "../workers";

type CsvState =
  | { readonly status: "empty" }
  | { readonly status: "reading" }
  | { readonly status: "ready"; readonly records: readonly string[][]; readonly source: string }
  /** Read fine, but it holds no rows at all. */
  | { readonly status: "no_rows" }
  /** Not a text file, or it could not be read. */
  | { readonly status: "failed" };

export interface CsvRecords {
  readonly state: CsvState;
  /** `source` names where the rows came from: the file name, or nothing for pasted text. */
  load(input: Blob | string, source: string): void;
  clear(): void;
}

/** Parses a file or pasted text off the main thread; a newer load supersedes one in flight. */
export function useCsvRecords(): CsvRecords {
  const [state, setState] = useState<CsvState>({ status: "empty" });
  const current = useRef<AbortController>(undefined);

  const load = useCallback((input: Blob | string, source: string) => {
    current.current?.abort();
    if (input instanceof File && !isCsvFile(input)) {
      setState({ status: "failed" });
      return;
    }
    const controller = new AbortController();
    current.current = controller;
    setState({ status: "reading" });
    csvParser.call(input, { signal: controller.signal }).then(
      (records) =>
        setState(records.length > 0 ? { status: "ready", records, source } : { status: "no_rows" }),
      () => {
        if (!controller.signal.aborted) setState({ status: "failed" });
      },
    );
  }, []);

  const clear = useCallback(() => {
    current.current?.abort();
    setState({ status: "empty" });
  }, []);

  return { state, load, clear };
}
