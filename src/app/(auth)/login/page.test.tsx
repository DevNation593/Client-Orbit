import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { stubApi } from "@/test/api";
import LoginPage from "./page";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
afterEach(() => vi.unstubAllGlobals());

it("returns to the requested page after signing in", async () => {
  stubApi(() => ({
    data: {
      user: { id: 1, name: "Ana", email: "ana@example.com" },
      tenant: { id: 1, name: "Norte" },
    },
  }));
  window.history.replaceState({}, "", "/login?next=%2Fcontacts%2F7");
  render(<LoginPage />);
  await userEvent.type(
    screen.getByLabelText("Correo electrónico"),
    "ana@example.com",
  );
  await userEvent.type(screen.getByLabelText("Contraseña"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/contacts/7"));
});
