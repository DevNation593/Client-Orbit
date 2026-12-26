import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  page,
  renderWithQuery,
  signIn,
  stubApi,
  stubResources,
} from "@/test/api";
import { useAuthStore } from "@/lib/auth-store";
import TeamSettingsPage from "./page";

afterEach(() => vi.unstubAllGlobals());

const permission = (key: string) => ({ key, description: key });
const roles = {
  data: [
    {
      id: 1,
      name: "Administrator",
      is_system: true,
      permissions: [
        "contacts.view",
        "contacts.create",
        "deals.view",
        "roles.manage",
        "drones.launch",
      ].map(permission),
    },
    {
      id: 2,
      name: "Ventas",
      description: "Equipo comercial",
      permissions: [permission("contacts.view")],
    },
    { id: 3, name: "Lectura", permissions: [permission("deals.view")] },
  ],
};
const users = page([
  {
    id: 50,
    user: { id: 5, name: "Luis", email: "luis@example.com" },
    role: { id: 2, name: "Ventas" },
    status: "active",
  },
]);
const manager = { permissions: ["users.manage", "roles.manage"] };

it("creates a role with the permissions of the catalogue", async () => {
  signIn(manager);
  const writes = stubResources({ roles, users });
  renderWithQuery(<TeamSettingsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Nuevo rol" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  const save = dialog.getByRole("button", { name: "Crear rol" });
  await userEvent.type(dialog.getByLabelText("Nombre"), "Soporte");
  // The API rejects a role without permissions.
  expect(save).toBeDisabled();
  const contacts = within(dialog.getByRole("group", { name: "Contactos" }));
  await userEvent.click(contacts.getByLabelText("Ver"));
  await userEvent.click(contacts.getByLabelText("Crear"));
  await userEvent.click(save);
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "POST",
        path: "roles",
        body: {
          name: "Soporte",
          description: "",
          permission_keys: ["contacts.create", "contacts.view"],
        },
      },
    ]),
  );
});

it("edits a role starting from its current permissions", async () => {
  signIn(manager);
  const writes = stubResources({ roles, users });
  renderWithQuery(<TeamSettingsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Ventas" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await userEvent.click(
    dialog.getByRole("button", { name: "Marcar todo en Oportunidades" }),
  );
  await userEvent.click(
    dialog.getByRole("button", { name: "Guardar cambios" }),
  );
  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: "PATCH",
        path: "roles/2",
        body: {
          name: "Ventas",
          description: "Equipo comercial",
          permission_keys: ["contacts.view", "deals.view"],
        },
      },
    ]),
  );
});

it("offers permissions this version has no translation for", async () => {
  signIn(manager);
  stubResources({ roles, users });
  renderWithQuery(<TeamSettingsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Ventas" }),
  );
  const group = within(screen.getByRole("group", { name: "Drones" }));
  expect(group.getByLabelText("Launch")).toBeInTheDocument();
});

it("protects system roles and roles in use", async () => {
  signIn(manager);
  stubResources({ roles, users });
  renderWithQuery(<TeamSettingsPage />);
  await screen.findByRole("button", { name: "Editar Ventas" });
  expect(
    screen.queryByRole("button", { name: /(Editar|Eliminar) Administrator/ }),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Eliminar Ventas" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/1 miembro/)).toBeInTheDocument();
  expect(
    dialog.queryByRole("button", { name: "Eliminar" }),
  ).not.toBeInTheDocument();
});

it("deletes a role nobody uses", async () => {
  signIn(manager);
  const writes = stubResources({ roles, users });
  renderWithQuery(<TeamSettingsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Eliminar Lectura" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  await waitFor(() =>
    expect(writes).toMatchObject([{ method: "DELETE", path: "roles/3" }]),
  );
});

it("refreshes the session after editing the role of the current user", async () => {
  signIn({ ...manager, role: { id: 2, name: "Ventas" } });
  stubApi((url, init) => {
    if (init?.method === "PATCH") return { data: {} };
    if (url.pathname.endsWith("/auth/me"))
      return {
        data: {
          user: { id: 1, name: "Ana", email: "a@x.co", permissions: ["nuevo"] },
          tenant: { id: 1, name: "Norte" },
        },
      };
    if (url.pathname.endsWith("/roles")) return roles;
    return url.pathname.endsWith("/users") ? users : { data: [] };
  });
  renderWithQuery(<TeamSettingsPage />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Editar Ventas" }),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Guardar cambios" }),
  );
  await waitFor(() =>
    expect(useAuthStore.getState().user?.permissions).toEqual(["nuevo"]),
  );
});

it("still lists members for someone who cannot manage roles", async () => {
  signIn({ permissions: ["users.manage"] });
  stubApi((url) => {
    if (url.pathname.endsWith("/roles"))
      return new Response(JSON.stringify({ message: "No", errors: {} }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    return url.pathname.endsWith("/users") ? users : { data: [] };
  });
  renderWithQuery(<TeamSettingsPage />);
  expect(await screen.findByText("luis@example.com")).toBeInTheDocument();
  expect(await screen.findByText(/No tienes permiso/)).toBeInTheDocument();
  expect(screen.getByText("Ventas")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Nuevo rol" }),
  ).not.toBeInTheDocument();
});
