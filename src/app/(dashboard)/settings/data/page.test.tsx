import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithQuery, signIn, stubApi } from "@/test/api";
import DataOperationsPage from "./page";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  signIn({ permissions: ["imports.create", "exports.create"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const nextPoll = () => act(() => vi.advanceTimersByTimeAsync(4100));

/** Answers each batch request with the next of its states. */
function serve(states: object[]) {
  const posts: { path: string; body: BodyInit | null | undefined }[] = [];
  let reads = 0;
  stubApi((url, init) => {
    const path = url.pathname.replace("/api/backend/", "");
    if (init?.method === "POST") {
      posts.push({ path, body: init.body });
      return { data: { id: 7, entity_type: "contacts", status: "queued" } };
    }
    if (/^(imports|exports)\/7$/.test(path))
      return {
        data: {
          id: 7,
          entity_type: "contacts",
          ...states[Math.min(reads++, states.length - 1)],
        },
      };
    return { data: [] };
  });
  return posts;
}

async function chooseFile(content: string) {
  await user.upload(
    screen.getByLabelText("Archivo a importar"),
    new File([content], "clientes.csv", { type: "text/csv" }),
  );
}

it("imports a file, follows its progress and reports each error", async () => {
  const posts = serve([
    { status: "processing" },
    {
      status: "completed",
      summary: {
        processed: 1,
        failed: 1,
        errors: [{ row: 3, message: "The canal field is required." }],
      },
    },
  ]);
  renderWithQuery(<DataOperationsPage />);
  await chooseFile("Nombre;Correo\nEva;e@x.co\n;sin@x.co\nLeo;l@x.co\n");
  expect(await screen.findByLabelText("Destino de Nombre")).toHaveValue(
    "first_name",
  );
  expect(
    screen.getByText(/Se omitirá 1 fila sin datos obligatorios: 3/),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Importar 2 filas" }));
  await waitFor(() => expect(posts).toHaveLength(1));
  const body = posts[0]!.body as FormData;
  expect(body.get("entity_type")).toBe("contacts");
  const sent = new TextDecoder().decode(
    await (body.get("file") as File).arrayBuffer(),
  );
  expect(sent).toBe("first_name,email\nEva,e@x.co\nLeo,l@x.co\n");

  const batches = within(
    await screen.findByRole("region", { name: "Operaciones recientes" }),
  );
  expect(await batches.findByText("Procesando")).toBeInTheDocument();
  await nextPoll();
  expect(await batches.findByText(/1 registro creado/)).toBeInTheDocument();
  expect(batches.getByText(/1 fila con error/)).toBeInTheDocument();
  // Row 3 for the API is row 4 of the file, because row 3 was not sent.
  expect(batches.getByText("Fila 4")).toBeInTheDocument();
  expect(batches.getByText("The canal field is required.")).toBeInTheDocument();
});

it("does not import until the required column is chosen", async () => {
  serve([]);
  renderWithQuery(<DataOperationsPage />);
  await chooseFile("Cliente X,Correo\nEva,e@x.co\n");
  expect(await screen.findByText(/Falta asignar: Nombre/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Importar/ })).toBeDisabled();
  await user.selectOptions(
    screen.getByLabelText("Destino de Cliente X"),
    "Nombre",
  );
  expect(screen.getByRole("button", { name: "Importar 1 fila" })).toBeEnabled();
});

it("explains when the file cannot be read", async () => {
  serve([]);
  renderWithQuery(<DataOperationsPage />);
  await user.upload(
    screen.getByLabelText("Archivo a importar"),
    new File(["no es un excel"], "roto.xlsx"),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /No se pudo leer el archivo/,
  );
});

it("hides database internals from a failed row", async () => {
  serve([
    {
      status: "completed",
      summary: {
        processed: 0,
        failed: 1,
        errors: [{ row: 2, message: "SQLSTATE[23502]: insert into contacts" }],
      },
    },
  ]);
  renderWithQuery(<DataOperationsPage />);
  await chooseFile("Nombre\nEva\n");
  await user.click(
    await screen.findByRole("button", { name: "Importar 1 fila" }),
  );
  expect(
    await screen.findByText(/La base de datos rechazó/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/SQLSTATE/)).not.toBeInTheDocument();
});

it("exports and downloads through a fresh link", async () => {
  const posts = serve([
    { status: "queued" },
    { status: "completed", row_count: 12, download_url: "https://s3/a" },
    { status: "completed", row_count: 12, download_url: "https://s3/b" },
  ]);
  const open = vi.fn();
  vi.stubGlobal("open", open);
  renderWithQuery(<DataOperationsPage />);
  await user.selectOptions(
    screen.getByLabelText("Entidad a exportar"),
    "deals",
  );
  await user.click(
    screen.getByRole("button", { name: "Solicitar exportación" }),
  );
  expect(await screen.findByText("En cola")).toBeInTheDocument();
  expect(JSON.parse(String(posts[0]!.body))).toEqual({ entity_type: "deals" });
  await nextPoll();
  expect(await screen.findByText(/12 registros/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Descargar CSV" }));
  // Links expire after ten minutes, so the first one may no longer work.
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith(
      "https://s3/b",
      "_blank",
      "noopener,noreferrer",
    ),
  );
});

it("says so when the server offers no download link", async () => {
  serve([{ status: "completed", row_count: 1 }]);
  renderWithQuery(<DataOperationsPage />);
  await user.click(
    screen.getByRole("button", { name: "Solicitar exportación" }),
  );
  expect(
    await screen.findByText(/el servidor no ofrece un enlace/i),
  ).toBeInTheDocument();
});

it("shows why an operation failed and stops asking", async () => {
  serve([{ status: "failed", error: "Disco lleno" }]);
  renderWithQuery(<DataOperationsPage />);
  await user.click(
    screen.getByRole("button", { name: "Solicitar exportación" }),
  );
  expect(await screen.findByText(/Disco lleno/)).toBeInTheDocument();
  const calls = vi.mocked(fetch).mock.calls.length;
  await nextPoll();
  expect(vi.mocked(fetch).mock.calls).toHaveLength(calls);
});

it("remembers operations after leaving the page, per workspace", async () => {
  serve([{ status: "processing" }]);
  const first = renderWithQuery(<DataOperationsPage />);
  await user.click(
    screen.getByRole("button", { name: "Solicitar exportación" }),
  );
  await screen.findByText("Procesando");
  first.unmount();
  const second = renderWithQuery(<DataOperationsPage />);
  expect(await screen.findByText("Procesando")).toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: /Quitar .* de la lista/ }),
  );
  expect(screen.queryByText("Procesando")).not.toBeInTheDocument();
  second.unmount();
});

it("shows only what the user may do", () => {
  signIn({ permissions: ["exports.create"] });
  serve([]);
  renderWithQuery(<DataOperationsPage />);
  expect(screen.queryByText("Importar datos")).not.toBeInTheDocument();
  expect(screen.getByText("Exportar datos")).toBeInTheDocument();
});

it("does not lose an import when the page is left while uploading", async () => {
  let accept = () => {};
  const accepted = new Promise<void>((resolve) => (accept = resolve));
  serve([{ status: "processing" }]);
  const answer = fetch;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") await accepted;
    return answer(url, init);
  });
  const first = renderWithQuery(<DataOperationsPage />);
  await chooseFile("Nombre\nEva\n");
  await user.click(
    await screen.findByRole("button", { name: "Importar 1 fila" }),
  );
  // Choosing another file now would mix both imports.
  expect(await screen.findByText("Enviando…")).toBeInTheDocument();
  expect(screen.getByLabelText("Archivo a importar")).toBeDisabled();
  expect(screen.getByLabelText("Entidad a importar")).toBeDisabled();
  first.unmount();
  await act(async () => {
    accept();
    await vi.advanceTimersByTimeAsync(50);
  });
  renderWithQuery(<DataOperationsPage />);
  expect(await screen.findByText(/clientes.csv/)).toBeInTheDocument();
});
