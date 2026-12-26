import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, renderWithQuery, signIn, stubApi } from "@/test/api";
import DealsPage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("pipeline=2"),
}));
beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

it("opens the pipeline from the link over the saved preference", async () => {
  window.localStorage.setItem("vantex:preference:1:deals.pipeline", "1");
  signIn();
  stubApi((url) =>
    url.pathname.endsWith("/pipelines")
      ? {
          data: [
            { id: 1, name: "Ventas", is_default: true, stages: [] },
            { id: 2, name: "Renovaciones", stages: [] },
          ],
        }
      : page([]),
  );
  renderWithQuery(<DealsPage />);
  await screen.findByRole("option", { name: "Renovaciones" });
  await waitFor(() =>
    expect(screen.getByLabelText("Seleccionar pipeline")).toHaveValue("2"),
  );
});
