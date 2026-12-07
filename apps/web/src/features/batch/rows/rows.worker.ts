import type { EncodeOptions } from "@quiet-render/encoder";
import { serveWorker } from "../../../engine/rpc";
import type { Table } from "../csv/parse";
import { analyzeRows, type BatchRow, type Mapping, makeFitCheck } from "./analyze";

export interface RowsRequest {
  readonly table: Table;
  readonly mapping: Mapping;
  readonly encodeOptions: EncodeOptions;
}

serveWorker<RowsRequest, BatchRow[]>(async ({ table, mapping, encodeOptions }) =>
  analyzeRows(table, mapping, makeFitCheck(encodeOptions)),
);
