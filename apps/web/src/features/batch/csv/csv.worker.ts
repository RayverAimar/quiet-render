import { serveWorker } from "../../../engine/rpc";
import { parseCsv } from "./parse";

serveWorker<Blob | string, string[][]>(async (source) =>
  parseCsv(typeof source === "string" ? source : await source.text()),
);
