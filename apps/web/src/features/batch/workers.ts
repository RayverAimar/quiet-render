import { createClient } from "../../engine/rpc";
import type { ZipProgress, ZipRequest, ZipResult } from "./output/protocol";
import type { BatchRow } from "./rows/analyze";
import type { RowsRequest } from "./rows/rows.worker";

export const csvParser = createClient<Blob | string, string[][]>(
  () =>
    new Worker(new URL("./csv/csv.worker.ts", import.meta.url), { type: "module", name: "csv" }),
);

export const zipper = createClient<ZipRequest, ZipResult, ZipProgress>(
  () =>
    new Worker(new URL("./output/zip.worker.ts", import.meta.url), { type: "module", name: "zip" }),
);

export const rowAnalyzer = createClient<RowsRequest, BatchRow[]>(
  () =>
    new Worker(new URL("./rows/rows.worker.ts", import.meta.url), {
      type: "module",
      name: "rows",
    }),
);
