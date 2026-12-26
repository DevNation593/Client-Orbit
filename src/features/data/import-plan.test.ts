import { expect, it } from "vitest";
import {
  buildImport,
  importTargets,
  sourceRow,
  suggestMapping,
} from "./import-plan";

const contacts = importTargets("contacts", []);
const leads = importTargets("leads", []);

it("recognises usual column names in Spanish and English", () => {
  expect(
    suggestMapping(
      ["Nombre", "APELLIDOS", "Correo electrónico", "phone", "Zodiaco"],
      contacts,
    ),
  ).toEqual(["first_name", "last_name", "email", "phone", ""]);
});

it("never suggests the same destination twice", () => {
  expect(suggestMapping(["Correo", "Email"], contacts)).toEqual(["email", ""]);
});

it("offers the custom fields the API can import", () => {
  const field = { id: 1, label: "Canal", name: "canal", type: "text" as const };
  const targets = importTargets("contacts", [
    { ...field, required: true },
    { ...field, id: 2, name: "etiquetas", type: "multi_select" },
    { ...field, id: 3, name: "viejo", active: false },
  ]);
  expect(targets.slice(contacts.length)).toEqual([
    { value: "custom_fields.canal", label: "Canal", required: true },
  ]);
});

it("sends only mapped columns, named as the API expects", () => {
  const plan = buildImport(
    "contacts",
    { headers: ["x", "Nombre", "Correo"], rows: [["1", "Eva", "e@x.co"]] },
    ["", "first_name", "email"],
    contacts,
  );
  expect(plan.csv).toBe("first_name,email\nEva,e@x.co\n");
  expect(plan.count).toBe(1);
});

it("leaves out rows without required data and remembers which", () => {
  const plan = buildImport(
    "contacts",
    {
      headers: ["Nombre", "Correo"],
      rows: [
        ["Eva", ""],
        ["", ""],
        ["", "sin@x.co"],
        ["Leo", ""],
      ],
    },
    ["first_name", "email"],
    contacts,
  );
  expect(plan.csv).toBe("first_name,email\nEva,\nLeo,\n");
  // File rows count from 1 and include the header; blank rows are no problem.
  expect(plan.skipped).toEqual([3, 4]);
  expect(plan.incomplete).toEqual([4]);
  // The API calls Leo's row 3, but in the file it is row 5.
  expect(sourceRow(2, plan.skipped)).toBe(2);
  expect(sourceRow(3, plan.skipped)).toBe(5);
});

it("stores statuses as the CRM does and fills in missing ones", () => {
  const plan = buildImport(
    "leads",
    {
      headers: ["Estado", "Correo"],
      rows: [
        ["Calificado", "a@x.co"],
        ["", "b@x.co"],
      ],
    },
    ["status", "email"],
    leads,
  );
  expect(plan.csv).toBe("status,email\nqualified,a@x.co\nnew,b@x.co\n");
});

it("omits an empty score, which the database would reject as text", () => {
  const plan = buildImport(
    "leads",
    {
      headers: ["Score", "Correo"],
      rows: [
        ["", "a@x.co"],
        ["7", "b@x.co"],
      ],
    },
    ["score", "email"],
    leads,
  );
  expect(plan.csv).toBe("email,score\na@x.co\nb@x.co,7\n");
});
