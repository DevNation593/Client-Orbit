export interface Table {
  headers: string[];
  /** Same width as the headers. Blank rows stay, so positions still match. */
  rows: string[][];
}

/**
 * Reads the file here instead of leaving it to the API, whose reader loses the
 * text of Excel files and only understands comma-separated plain UTF-8.
 */
export async function readTable(file: File): Promise<Table> {
  const [headers = [], ...rows] = /\.xlsx$/i.test(file.name)
    ? await readExcel(file)
    : parseCsv(decode(await file.arrayBuffer()));
  return {
    headers: headers.map((header) => header.trim()),
    rows: rows.map((row) => headers.map((_, index) => row[index] ?? "")),
  };
}

export function toCsv(rows: string[][]) {
  return rows.map((row) => row.map(quote).join(",") + "\n").join("");
}

async function readExcel(file: File) {
  const { readSheet } = await import("read-excel-file/universal-single-thread");
  const rows = (await readSheet(file)) as unknown[][];
  return rows.map((row) => row.map(cellText));
}

function cellText(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    const iso = value.toISOString();
    return iso.endsWith("T00:00:00.000Z")
      ? iso.slice(0, 10)
      : iso.slice(0, 19).replace("T", " ");
  }
  return String(value);
}

function decode(buffer: ArrayBuffer) {
  const [first, second] = new Uint8Array(buffer);
  // "Unicode text" from Excel.
  if (first === 0xff && second === 0xfe)
    return new TextDecoder("utf-16le").decode(buffer);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function parseCsv(text: string) {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    rows.push([...row, cell]);
    row = [];
    cell = "";
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') {
        cell += char;
        index++;
      } else quoted = false;
    } else if (char === '"' && !cell) quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") endRow();
    else if (char !== "\r" || text[index + 1] !== "\n") cell += char;
  }
  if (cell || row.length) endRow();
  return rows;
}

/** The most frequent candidate in the header line, outside quotes. */
function detectDelimiter(text: string) {
  const header = text
    .slice(0, 10_000)
    .replace(/"[^"]*"/g, "")
    .split("\n")[0]!;
  const count = (candidate: string) => header.split(candidate).length;
  return [",", ";", "\t"].reduce((best, candidate) =>
    count(candidate) > count(best) ? candidate : best,
  );
}

function quote(value: string) {
  if (!/[",\n\r]/.test(value)) return value;
  // PHP reads a backslash before a quote as an escape, so keep them apart.
  return `"${value.replace(/\\(?="|$)/g, "\\ ").replaceAll('"', '""')}"`;
}
