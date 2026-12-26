import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithQuery, signIn, stubResources } from "@/test/api";
import CustomFieldsPage from "./page";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
beforeEach(() => signIn({ is_platform_admin: true }));
afterEach(() => vi.unstubAllGlobals());

const resources = {
  "entity-definitions": { data: [] },
  "field-definitions": {
    data: [
      {
        id: 4,
        entity_type: "contacts",
        name: "canal",
        label: "Canal",
        type: "select",
        required: false,
        options: ["Web", "Feria"],
      },
    ],
  },
};

const openEditor = async () => {
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Canal" }),
  );
  return within(screen.getByRole("dialog"));
};

it("updates the label, the options and whether it is required", async () => {
  const writes = stubResources(resources);
  renderWithQuery(<CustomFieldsPage />);
  const dialog = await openEditor();
  await userEvent.type(dialog.getByLabelText("Etiqueta"), " de origen");
  await userEvent.type(dialog.getByLabelText(/Opciones/), "\nReferido");
  await userEvent.click(dialog.getByLabelText("Campo obligatorio"));
  await userEvent.click(
    dialog.getByRole("button", { name: "Guardar cambios" }),
  );
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "PATCH",
        path: "field-definitions/4",
        body: {
          entity_type: "contacts",
          name: "canal",
          type: "select",
          label: "Canal de origen",
          required: true,
          options: ["Web", "Feria", "Referido"],
        },
      },
    ]),
  );
});

it("locks what would break the values already stored", async () => {
  stubResources(resources);
  renderWithQuery(<CustomFieldsPage />);
  const dialog = await openEditor();
  expect(dialog.getByLabelText("Entidad")).toBeDisabled();
  expect(dialog.getByLabelText("Nombre interno")).toBeDisabled();
  expect(dialog.getByLabelText("Tipo")).toBeDisabled();
});

it("creates a field", async () => {
  const writes = stubResources(resources);
  renderWithQuery(<CustomFieldsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Nuevo campo" }),
  );
  await userEvent.type(screen.getByLabelText("Nombre interno"), "zona");
  await userEvent.type(screen.getByLabelText("Etiqueta"), "Zona");
  await userEvent.click(screen.getByRole("button", { name: "Crear campo" }));
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "POST",
        path: "field-definitions",
        body: {
          entity_type: "contacts",
          name: "zona",
          label: "Zona",
          type: "text",
          required: false,
        },
      },
    ]),
  );
});
