import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithQuery, stubApi } from "@/test/api";
import { Customer360Panels } from "./customer360";

afterEach(() => vi.unstubAllGlobals());

const panels = (
  <Customer360Panels
    contact={{ id: 1, first_name: "Ana" }}
    deals={[]}
    files={[{ id: 9, filename: "contrato.pdf" }]}
    organizations={[]}
    relations={[]}
    tasks={[]}
  />
);

it("opens the temporary file URL instead of the API response", async () => {
  stubApi(() => ({ data: { url: "https://files.example/contrato.pdf" } }));
  const open = vi.fn();
  vi.stubGlobal("open", open);
  renderWithQuery(panels);
  await userEvent.click(screen.getByText("contrato.pdf"));
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith(
      "https://files.example/contrato.pdf",
      "_blank",
      "noopener,noreferrer",
    ),
  );
});

it("tells the user when the download fails", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  renderWithQuery(panels);
  await userEvent.click(screen.getByText("contrato.pdf"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No se pudo descargar",
  );
});
