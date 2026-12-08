import { NO_CAMPAIGN } from "@quiet-render/payloads";
import { defaultDesign, encodeOptionsFor } from "@quiet-render/render";
import { expect, test } from "vitest";
import type { Table } from "../csv/parse";
import { analyzeRows, type Mapping, makeFitCheck, sampleRows } from "./analyze";

const EMV =
  "00020101021126360014com.example.pay0114+5199999999995204000053036045802PE5909Comercio16004Lima6304";

const fits = makeFitCheck(encodeOptionsFor(defaultDesign, "print"));

const BASE = { campaign: NO_CAMPAIGN, form: { columns: {}, fixed: {} } } as const;

const URL_COLUMN: Mapping = {
  ...BASE,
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
    {
      ...BASE,
      ...BASE,
      kind: "text",
      source: { mode: "column", column: 0 },
      nameColumn: null,
      captionColumn: null,
    },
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
      ...BASE,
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
    ...BASE,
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

test("a campaign is added to every link, keeping query parameters and existing utm ones", () => {
  const table: Table = {
    columns: ["mesa", "url"],
    rows: [
      ["1", "ejemplo.com/a?mesa=1"],
      ["2", "https://ejemplo.com/b?utm_source=correo"],
    ],
  };
  const rows = analyzeRows(
    table,
    {
      ...URL_COLUMN,
      campaign: { ...NO_CAMPAIGN, source: "flyer", medium: "qr" },
    },
    fits,
  );
  expect(rows.map((row) => row.payload)).toEqual([
    "https://ejemplo.com/a?mesa=1&utm_source=flyer&utm_medium=qr",
    "https://ejemplo.com/b?utm_source=correo&utm_medium=qr",
  ]);
});

test("a campaign never touches text rows", () => {
  const [row] = analyzeRows(
    { columns: ["t"], rows: [["https://ejemplo.com"]] },
    {
      ...BASE,
      kind: "text",
      source: { mode: "column", column: 0 },
      nameColumn: null,
      captionColumn: null,
      campaign: { ...NO_CAMPAIGN, source: "x" },
    },
    fits,
  );
  expect(row?.payload).toBe("https://ejemplo.com");
});

const WIFI: Mapping = {
  ...BASE,
  kind: "wifi",
  source: { mode: "column", column: 0 },
  form: { columns: { ssid: 0, password: 1 }, fixed: { security: "WPA", hidden: false } },
  nameColumn: null,
  captionColumn: null,
};

test("wifi rows are escaped by Create's codec and keep their case", () => {
  const rows = analyzeRows(
    {
      columns: ["red", "clave"],
      rows: [
        ["Casa;Ana", "clave:uno\\2"],
        ["", ""],
        ["Bar", ""],
      ],
    },
    WIFI,
    fits,
  );
  expect(rows[0]?.payload).toBe("WIFI:T:WPA;S:Casa\\;Ana;P:clave\\:uno\\\\2;;");
  expect(rows[1]?.problems).toEqual([{ code: "empty" }]);
  expect(rows[2]?.problems.map((problem) => problem.code)).toEqual(["issue"]);
});

test("contact rows build a vCard from the mapped columns and the fixed country", () => {
  const [row] = analyzeRows(
    { columns: ["nombre", "cel"], rows: [["Ana", "987654321"]] },
    {
      ...BASE,
      kind: "vcard",
      source: { mode: "column", column: 0 },
      form: { columns: { firstName: 0, mobile: 1 }, fixed: { country: "PE" } },
      nameColumn: null,
      captionColumn: null,
    },
    fits,
  );
  expect(row?.problems).toEqual([]);
  expect(row?.payload).toContain("FN:Ana");
  expect(row?.payload).toContain("+51987654321");
});
