import { defaultDesign, encodeOptionsFor } from "@quiet-render/render";
import { expect, test } from "vitest";
import type { Table } from "../csv/parse";
import { analyzeRows, type Mapping, makeFitCheck, sampleRows } from "./analyze";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

const fits = makeFitCheck(encodeOptionsFor(defaultDesign, "print"));

const URL_COLUMN: Mapping = {
  kind: "url",
  source: { mode: "column", column: 1 },
  nameColumn: 0,
  captionColumn: 0,
};

function codes(table: Table, mapping: Mapping = URL_COLUMN) {
  return analyzeRows(table, mapping, fits).map((row) => row.problems.map((p) => p.code));
}

test("a link column builds links and flags empty, repeated, refused and dangerous rows", () => {
  const table: Table = {
    columns: ["mesa", "url"],
    rows: [
      ["Mesa 1", "ejemplo.com/1"],
      ["Mesa 2", " "],
      ["Mesa 3", "https://ejemplo.com/1"],
      ["Mesa 4", `https://ejemplo.com/pagar?d=${EMV}`],
      ["Mesa 5", "https://user:pass@ejemplo.com"],
      ["Mesa 6", "javascript:alert(1)"],
    ],
  };
  const rows = analyzeRows(table, URL_COLUMN, fits);
  expect(rows[0]).toMatchObject({
    number: 1,
    payload: "https://ejemplo.com/1",
    name: "Mesa 1",
    problems: [],
  });
  expect(codes(table)).toEqual([[], ["empty"], ["duplicate"], ["issue"], ["danger"], ["issue"]]);
  expect(rows[2]?.problems[0]).toEqual({ code: "duplicate", of: 1 });
  const refused = rows[3]?.problems[0];
  expect(refused?.code === "issue" && refused.issue.code).toBe("payment_payload_refused");
});

test("cautions such as plain http or a shortener are kept as notes and do not skip the row", () => {
  const table: Table = {
    columns: ["mesa", "url"],
    rows: [
      ["Mesa 1", "http://bit.ly/3xYzAbC"],
      ["Mesa 2", "https://ejemplo.com"],
    ],
  };
  const [short, clean] = analyzeRows(table, URL_COLUMN, fits);
  expect(short?.problems).toEqual([]);
  expect(short?.payload).toBe("http://bit.ly/3xYzAbC");
  expect(short?.notes.map((note) => note.code)).toEqual(["url.insecure_http", "url.shortener"]);
  expect(clean?.notes).toEqual([]);
  expect(sampleRows([short, clean].filter((row) => row !== undefined))).toHaveLength(2);
});

test("a payment payload is refused as text too", () => {
  const table: Table = { columns: ["t"], rows: [[EMV]] };
  const [row] = analyzeRows(
    table,
    { kind: "text", source: { mode: "column", column: 0 }, nameColumn: null, captionColumn: null },
    fits,
  );
  expect(row?.payload).toBe("");
  expect(row?.problems).toEqual([
    { code: "issue", issue: expect.objectContaining({ code: "payment_payload_refused" }) },
  ]);
});

test("a template fills each row, and text over a version 40 symbol is too long", () => {
  const table: Table = { columns: ["numero"], rows: [["7"], ["x".repeat(3000)]] };
  const rows = analyzeRows(
    table,
    {
      kind: "text",
      source: { mode: "template", template: "Mesa {{numero}}" },
      nameColumn: null,
      captionColumn: null,
    },
    fits,
  );
  expect(rows[0]).toMatchObject({ payload: "Mesa 7", name: undefined, caption: "", problems: [] });
  expect(rows[1]?.problems).toEqual([{ code: "too_long" }]);
});

test("the fit check is exact near capacity, where the quick byte bound does not decide", () => {
  const digits = "1".repeat(3000);
  expect(fits(digits)).toBe(true);
  expect(fits("1".repeat(4500))).toBe(false);
});

test("samples are the first, last and longest good rows, each once", () => {
  const table: Table = {
    columns: ["t"],
    rows: [[""], ["a"], ["ccc"], ["bb"], [""]],
  };
  const text: Mapping = {
    kind: "text",
    source: { mode: "column", column: 0 },
    nameColumn: null,
    captionColumn: null,
  };
  const samples = sampleRows(analyzeRows(table, text, fits));
  expect(samples.map((s) => [s.role, s.row.number])).toEqual([
    ["first", 2],
    ["last", 4],
    ["longest", 3],
  ]);
  expect(sampleRows(analyzeRows({ columns: ["t"], rows: [["solo"]] }, text, fits))).toHaveLength(1);
  expect(sampleRows([])).toEqual([]);
});
