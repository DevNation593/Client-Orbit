import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useAuthStore } from "@/lib/auth-store";
import { AppShell } from "./app-shell";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/deals",
}));

it("keeps the query string when sending a visitor to login", () => {
  useAuthStore.setState({ user: null, ready: true });
  window.history.replaceState({}, "", "/deals?pipeline=3");
  render(<AppShell>contenido</AppShell>);
  expect(replace).toHaveBeenCalledWith("/login?next=%2Fdeals%3Fpipeline%3D3");
});
