import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithQuery, signIn, stubApi, stubResources } from "@/test/api";
import PipelinesPage from "./page";

const stage = (id: number, name: string, position: number, extra = {}) => ({
  id,
  pipeline_id: 1,
  name,
  position,
  probability: position * 10,
  color: "#123456",
  is_won: false,
  is_lost: false,
  ...extra,
});
const pipelines = {
  data: [
    {
      id: 1,
      name: "Ventas",
      description: "Directas",
      is_default: true,
      stages: [
        stage(11, "Propuesta", 2),
        stage(10, "Nuevo", 1),
        stage(12, "Ganado", 3, { is_won: true }),
      ],
    },
  ],
};
beforeEach(() => signIn({ is_platform_admin: true }));
afterEach(() => vi.unstubAllGlobals());

const openEditor = async () => {
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Ventas" }),
  );
  return within(screen.getByRole("dialog"));
};

it("leaves the stages out of the request when only the name changes", async () => {
  const writes = stubResources({ pipelines });
  renderWithQuery(<PipelinesPage />);
  const dialog = await openEditor();
  await userEvent.clear(dialog.getByLabelText("Nombre"));
  await userEvent.type(dialog.getByLabelText("Nombre"), "Comercial");
  await userEvent.click(
    dialog.getByRole("button", { name: "Guardar cambios" }),
  );
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "PATCH",
        path: "pipelines/1",
        body: { name: "Comercial", description: "Directas" },
      },
    ]),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

it("keeps stage ids when stages are reordered, renamed and added", async () => {
  const writes = stubResources({ pipelines });
  renderWithQuery(<PipelinesPage />);
  const dialog = await openEditor();
  await userEvent.click(
    dialog.getByRole("button", { name: "Subir Propuesta" }),
  );
  await userEvent.type(dialog.getByLabelText("Etapa 1"), " enviada");
  await userEvent.click(dialog.getByRole("button", { name: "Añadir etapa" }));
  await userEvent.type(dialog.getByLabelText("Etapa 4"), "Perdido");
  await userEvent.selectOptions(dialog.getByLabelText("Resultado 4"), "lost");
  await userEvent.click(
    dialog.getByRole("button", { name: "Guardar cambios" }),
  );
  await waitFor(() => expect(writes).toHaveLength(1));
  const { stages } = writes[0]!.body as { stages: unknown[] };
  expect(stages).toEqual([
    {
      id: 11,
      name: "Propuesta enviada",
      position: 1,
      probability: 20,
      color: "#123456",
      is_won: false,
      is_lost: false,
    },
    expect.objectContaining({ id: 10, position: 2 }),
    expect.objectContaining({ id: 12, position: 3, is_won: true }),
    {
      name: "Perdido",
      position: 4,
      probability: 0,
      is_won: false,
      is_lost: true,
    },
  ]);
});

it("only offers removal for stages that are not saved yet", async () => {
  stubResources({ pipelines });
  renderWithQuery(<PipelinesPage />);
  const dialog = await openEditor();
  // The API ignores omitted stages, so removing a saved one would do nothing.
  expect(
    dialog.queryByRole("button", { name: "Quitar Nuevo" }),
  ).not.toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "Añadir etapa" }));
  await userEvent.click(dialog.getByRole("button", { name: "Quitar etapa 4" }));
  expect(dialog.queryByLabelText("Etapa 4")).not.toBeInTheDocument();
});

it("creates a pipeline with its closing stage marked as won", async () => {
  const writes = stubResources({ pipelines });
  renderWithQuery(<PipelinesPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Nuevo pipeline" }),
  );
  await userEvent.type(screen.getByLabelText("Nombre"), "Renovaciones");
  await userEvent.click(screen.getByRole("button", { name: "Crear pipeline" }));
  await waitFor(() => expect(writes).toHaveLength(1));
  const body = writes[0]!.body as { stages: Record<string, unknown>[] };
  expect(body).toMatchObject({ name: "Renovaciones", active: true });
  expect(body.stages.map((entry) => [entry.name, entry.is_won])).toEqual([
    ["Nuevo", false],
    ["Contactado", false],
    ["Propuesta", false],
    ["Ganado", true],
  ]);
});

it("keeps the editor open and shows why the API refused", async () => {
  stubApi((url, init) => {
    if (init?.method === "PATCH")
      return new Response(
        JSON.stringify({
          message: "Datos no válidos.",
          errors: { name: ["El nombre ya existe."] },
        }),
        { status: 422, headers: { "Content-Type": "application/json" } },
      );
    return url.pathname.endsWith("/pipelines") ? pipelines : undefined;
  });
  renderWithQuery(<PipelinesPage />);
  const dialog = await openEditor();
  await userEvent.click(
    dialog.getByRole("button", { name: "Guardar cambios" }),
  );
  expect(await dialog.findByRole("alert")).toHaveTextContent(
    "El nombre ya existe.",
  );
});

it("hides the management actions without permission", async () => {
  signIn({ permissions: ["pipelines.view"] });
  stubResources({ pipelines });
  renderWithQuery(<PipelinesPage />);
  await screen.findByText("Ventas");
  expect(
    screen.queryByRole("button", { name: /Editar|Eliminar|Nuevo pipeline/ }),
  ).not.toBeInTheDocument();
});
