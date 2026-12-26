import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readTable, toCsv } from "./table";

const file = (content: BlobPart, name = "datos.csv") =>
  new File([content], name);

it("reads the CSV that Excel saves in Spanish", async () => {
  // Semicolons and a byte order mark, which the API does not understand.
  await expect(
    readTable(file("\ufeffNombre;Correo\r\nEva;eva@x.co\r\n")),
  ).resolves.toEqual({
    headers: ["Nombre", "Correo"],
    rows: [["Eva", "eva@x.co"]],
  });
});

it("reads files saved with the old Windows encoding", async () => {
  const bytes = new Uint8Array([78, 10, 80, 101, 241, 97]); // "N\nPeña"
  expect((await readTable(file(bytes))).rows).toEqual([["Peña"]]);
});

it("respects quotes, line breaks inside a cell and blank rows", async () => {
  const table = await readTable(
    file('Nombre,Nota\n"Paz, Leo","dice ""hola""\ny adiós"\n\nEva,'),
  );
  expect(table.rows).toEqual([
    ["Paz, Leo", 'dice "hola"\ny adiós'],
    ["", ""],
    ["Eva", ""],
  ]);
});

it("keeps every column of an Excel file in its place", async () => {
  const table = await readTable(
    file(readFileSync("src/test/fixtures/contacts.xlsx"), "Lista.XLSX"),
  );
  expect(table).toEqual({
    headers: ["Nombre", "Apellido", "Correo", "Alta"],
    rows: [
      ["Eva", "", "eva@x.co", "2026-01-05"],
      ["Leo", "Paz", "leo@x.co", ""],
    ],
  });
});

it("writes a CSV that can be read back", async () => {
  const rows = [
    ["a", "b"],
    ['di "x", y', "dos\nlíneas"],
  ];
  const table = await readTable(file(toCsv(rows)));
  expect([table.headers, ...table.rows]).toEqual(rows);
});
