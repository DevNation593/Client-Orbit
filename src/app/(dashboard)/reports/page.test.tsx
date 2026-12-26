import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { page, renderWithQuery, signIn, stubApi } from "@/test/api";
import ReportsPage from "./page";

afterEach(() => vi.unstubAllGlobals());

it("reports real deals instead of sample figures", async () => {
  signIn();
  const base = { pipeline_id: 1, stage_id: 10, value: 100, currency: "USD" };
  stubApi((url) =>
    url.pathname.endsWith("/pipelines")
      ? {
          data: [
            {
              id: 1,
              name: "Ventas",
              stages: [{ id: 10, pipeline_id: 1, name: "Nuevo", position: 1 }],
            },
          ],
        }
      : page([
          { id: 1, name: "A", ...base },
          { id: 2, name: "B", ...base, status: "won" },
          { id: 3, name: "C", ...base, status: "won" },
          { id: 4, name: "D", ...base, status: "lost" },
        ]),
  );
  renderWithQuery(<ReportsPage />);
  expect(await screen.findByLabelText("Nuevo: 1")).toBeInTheDocument();
  expect(screen.getByText("67%")).toBeInTheDocument();
  expect(screen.queryByText("82%")).not.toBeInTheDocument();
});
