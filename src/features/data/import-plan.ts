import type { FieldDefinition } from "@/types/domain";
import { toCsv, type Table } from "./table";

export type ImportEntity = "contacts" | "organizations" | "leads";

export interface ImportTarget {
  value: string;
  label: string;
  required?: boolean;
}

const labels: Record<string, string> = {
  first_name: "Nombre",
  last_name: "Apellido",
  email: "Correo",
  phone: "Teléfono",
  source: "Origen",
  name: "Nombre comercial",
  legal_name: "Razón social",
  website: "Sitio web",
  status: "Estado",
  score: "Puntuación",
};

const builtin: Record<ImportEntity, string[]> = {
  contacts: ["first_name", "last_name", "email", "phone", "status"],
  organizations: ["name", "legal_name", "email", "phone", "website"],
  leads: [
    "first_name",
    "last_name",
    "email",
    "phone",
    "source",
    "status",
    "score",
  ],
};
const required: Partial<Record<ImportEntity, string>> = {
  contacts: "first_name",
  organizations: "name",
};

/** Other usual names for a column, already normalised. */
const aliases: Record<string, string[]> = {
  first_name: ["nombres", "name"],
  last_name: ["apellidos", "surname"],
  email: ["correo electronico", "mail", "e mail"],
  phone: ["telefonos", "celular", "movil", "tel"],
  source: ["fuente"],
  name: ["nombre", "empresa", "organizacion", "company"],
  website: ["web", "url", "pagina web"],
  score: ["score", "puntaje"],
};

const statuses: Partial<Record<ImportEntity, Record<string, string>>> = {
  contacts: {
    "": "active",
    activo: "active",
    prospecto: "prospect",
    inactivo: "inactive",
  },
  leads: {
    "": "new",
    nuevo: "new",
    calificado: "qualified",
    convertido: "converted",
    descartado: "lost",
  },
};

// A cell of text cannot hold these: lists, or ids nobody has in a spreadsheet.
const unsupportedTypes = ["multi_select", "user", "relation", "file"];

export function importTargets(
  entity: ImportEntity,
  fields: FieldDefinition[],
): ImportTarget[] {
  return [
    ...builtin[entity].map((value) => ({
      value,
      label: labels[value]!,
      required: required[entity] === value,
    })),
    ...fields
      .filter(
        (field) =>
          field.active !== false && !unsupportedTypes.includes(field.type),
      )
      .map((field) => ({
        value: `custom_fields.${field.name}`,
        label: field.label,
        required: Boolean(field.required),
      })),
  ];
}

export function suggestMapping(headers: string[], targets: ImportTarget[]) {
  const free = [...targets];
  return headers.map((header) => {
    const name = normalise(header);
    const index = free.findIndex(({ value, label }) =>
      [value.replace("custom_fields.", ""), label, ...(aliases[value] ?? [])]
        .map(normalise)
        .includes(name),
    );
    return index < 0 ? "" : free.splice(index, 1)[0]!.value;
  });
}

export function buildImport(
  entity: ImportEntity,
  table: Table,
  mapping: string[],
  targets: ImportTarget[],
) {
  const columns = mapping
    .map((target, index) => ({ target, index }))
    .filter(({ target }) => target)
    // Last, because only trailing cells can be left out of a row.
    .sort(
      (a, b) => Number(a.target === "score") - Number(b.target === "score"),
    );
  const mandatory = new Set(
    targets.filter((target) => target.required).map(({ value }) => value),
  );
  const rows: string[][] = [];
  const skipped: number[] = [];
  const incomplete: number[] = [];

  table.rows.forEach((source, position) => {
    const fileRow = position + 2;
    const values = columns.map(({ index }) => source[index]!.trim());
    const blank = values.every((value) => !value);
    if (
      blank ||
      columns.some(
        ({ target }, index) => mandatory.has(target) && !values[index],
      )
    ) {
      skipped.push(fileRow);
      if (!blank) incomplete.push(fileRow);
      return;
    }
    rows.push(
      columns.flatMap(({ target }, index) => {
        const value = values[index]!;
        if (target === "status")
          return statuses[entity]?.[normalise(value)] ?? value;
        // The database rejects an empty text as a number.
        return target === "score" && !value ? [] : value;
      }),
    );
  });

  return {
    csv: toCsv([columns.map(({ target }) => target), ...rows]),
    count: rows.length,
    /** Rows of the file that are not sent, to translate the reported ones. */
    skipped,
    /** The skipped ones that did have data. */
    incomplete,
  };
}

/** Finds in the original file a row numbered by the API. */
export function sourceRow(apiRow: number, skipped: number[]) {
  return skipped.reduce((row, gap) => (gap <= row ? row + 1 : row), apiRow);
}

function normalise(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
