import { serveWorker } from "../../../engine/rpc";
import { parseCsv } from "./parse";
import { looksBinary } from "./source";

serveWorker<Blob | string, string[][]>(async (source) => {
  const text = typeof source === "string" ? source : await source.text();
  if (looksBinary(text)) throw new Error("not_text");
  return parseCsv(text);
});
