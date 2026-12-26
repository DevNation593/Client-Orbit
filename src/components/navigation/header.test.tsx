import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { page, renderWithQuery, signIn, stubApi } from "@/test/api";
import { Header } from "./header";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));
afterEach(() => vi.unstubAllGlobals());

it("shows the role of the current user", () => {
  stubApi(() => page([]));
  signIn({ role: { id: 3, name: "Ventas" } });
  renderWithQuery(<Header onMenu={() => undefined} />);
  expect(screen.getByText("Ventas")).toBeInTheDocument();
  expect(screen.queryByText("Administrador")).not.toBeInTheDocument();
});
