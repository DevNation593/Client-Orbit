import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithQuery, signIn, stubResources } from "@/test/api";
import AutomationsPage from "./page";

const automation = {
  id: 7,
  name: "Seguimiento",
  event_type: "lead.created",
  active: true,
  version: 3,
  config: {
    trigger: { type: "lead.created" },
    conditions: [
      { field: "score", operator: "gt", value: 50 },
      { field: "source", operator: "eq", value: "web" },
    ],
    actions: [
      { type: "create_task", title: "Llamar", due_in_days: 2 },
      { type: "send_email", title: "Bienvenida" },
    ],
    throttle: 5,
  },
};

beforeEach(() => signIn({ is_platform_admin: true }));
afterEach(() => vi.unstubAllGlobals());

const openEditor = async () => {
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Seguimiento" }),
  );
  return within(screen.getByRole("dialog"));
};
const save = (dialog: ReturnType<typeof within>) =>
  userEvent.click(dialog.getByRole("button", { name: "Guardar cambios" }));

it("pauses an active automation", async () => {
  const writes = stubResources({ automations: { data: [automation] } });
  renderWithQuery(<AutomationsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Pausar Seguimiento" }),
  );
  await waitFor(() =>
    expect(writes).toEqual([
      { method: "PATCH", path: "automations/7", body: { active: false } },
    ]),
  );
});

it("resumes a paused automation", async () => {
  const writes = stubResources({
    automations: { data: [{ ...automation, active: false }] },
  });
  renderWithQuery(<AutomationsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Activar Seguimiento" }),
  );
  await waitFor(() => expect(writes[0]?.body).toEqual({ active: true }));
});

it("leaves the rule out of the request when only the name changes", async () => {
  const writes = stubResources({ automations: { data: [automation] } });
  renderWithQuery(<AutomationsPage />);
  const dialog = await openEditor();
  await userEvent.type(dialog.getByLabelText("Nombre"), " web");
  await save(dialog);
  await waitFor(() =>
    expect(writes[0]?.body).toEqual({ name: "Seguimiento web" }),
  );
});

it("keeps the parts of the rule the form does not show", async () => {
  const writes = stubResources({ automations: { data: [automation] } });
  renderWithQuery(<AutomationsPage />);
  const dialog = await openEditor();
  const title = dialog.getByLabelText("Descripción de la acción");
  await userEvent.clear(title);
  await userEvent.type(title, "Escribir");
  await save(dialog);
  await waitFor(() =>
    expect(writes[0]?.body).toEqual({
      name: "Seguimiento",
      event_type: "lead.created",
      config: {
        ...automation.config,
        actions: [
          { type: "create_task", title: "Escribir", due_in_days: 2 },
          automation.config.actions[1],
        ],
      },
    }),
  );
});

it("does not silently replace a trigger the form does not know", async () => {
  stubResources({
    automations: { data: [{ ...automation, event_type: "deal.won" }] },
  });
  renderWithQuery(<AutomationsPage />);
  const dialog = await openEditor();
  expect(dialog.getByLabelText("Evento")).toHaveValue("deal.won");
});

it("creates an automation", async () => {
  const writes = stubResources({ automations: { data: [automation] } });
  renderWithQuery(<AutomationsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Nueva automatización" }),
  );
  await userEvent.type(screen.getByLabelText("Nombre"), "Nueva");
  await userEvent.click(
    screen.getByRole("button", { name: "Guardar automatización" }),
  );
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "POST",
        path: "automations",
        body: {
          name: "Nueva",
          event_type: "contact.created",
          active: true,
          version: 1,
          config: {
            trigger: { type: "contact.created" },
            conditions: [],
            actions: [{ type: "create_task", title: "Dar seguimiento" }],
          },
        },
      },
    ]),
  );
});
