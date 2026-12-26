import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, renderWithQuery, signIn, stubApi } from "@/test/api";
import DashboardPage from "./page";

const status = (url: URL) => url.searchParams.get("filter[status][value]");
const deal = (id: number, value: number, extra = {}) => ({
  id,
  name: `Negocio ${id}`,
  pipeline_id: 1,
  stage_id: 10,
  value,
  currency: "USD",
  ...extra,
});

beforeEach(() => {
  signIn();
  stubApi((url) => {
    const resource = url.pathname.split("/").pop();
    if (resource === "leads")
      return page([], { converted: 5, lost: 3 }[status(url) ?? ""] ?? 20);
    if (resource === "tasks")
      return page([], { pending: 30, in_progress: 4 }[status(url) ?? ""] ?? 99);
    if (resource === "deals")
      return url.searchParams.get("page") === "2"
        ? page([deal(2, 500), deal(3, 9000, { status: "won" })], 3, 2)
        : page([deal(1, 200)], 3, 2);
    if (resource === "pipelines")
      return {
        data: [
          {
            id: 1,
            name: "Ventas",
            is_default: true,
            stages: [{ id: 10, pipeline_id: 1, name: "Nuevo", position: 1 }],
          },
        ],
      };
    return page([]);
  });
});
afterEach(() => vi.unstubAllGlobals());

const kpi = (label: string) => screen.getByText(label).parentElement;

it("computes the indicators from every record", async () => {
  renderWithQuery(<DashboardPage />);
  await waitFor(() => expect(kpi("Valor en pipeline")).toHaveTextContent("700"));
  await waitFor(() => expect(kpi("Leads activos")).toHaveTextContent("12"));
  await waitFor(() => expect(kpi("Tareas abiertas")).toHaveTextContent("34"));
});

it("does not show invented trends", async () => {
  renderWithQuery(<DashboardPage />);
  await waitFor(() => expect(kpi("Leads activos")).toHaveTextContent("12"));
  expect(screen.queryByText("+8.2%")).not.toBeInTheDocument();
  expect(screen.queryByText("Conversión estimada")).not.toBeInTheDocument();
  expect(await screen.findByLabelText("Nuevo: 2")).toBeInTheDocument();
});
