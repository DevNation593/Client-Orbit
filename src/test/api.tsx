import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { useAuthStore } from "@/lib/auth-store";
import type { User } from "@/types/domain";

type Handler = (url: URL, init?: RequestInit) => unknown;

/** Replaces the network boundary; everything above fetch stays real. */
export function stubApi(handler: Handler) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const result = handler(url, init) ?? page([]);
    if (result instanceof Response) return Promise.resolve(result);
    return Promise.resolve(
      new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Serves GET requests from `resources` and records the body of every write. */
export function stubResources(resources: Record<string, unknown>) {
  const writes: { method: string; path: string; body: unknown }[] = [];
  stubApi((url, init) => {
    const path = url.pathname.replace("/api/backend/", "");
    if (init?.method === "GET") return resources[path];
    writes.push({
      method: init?.method ?? "",
      path,
      body: JSON.parse(String(init?.body ?? "null")) as unknown,
    });
    return { data: {} };
  });
  return writes;
}

export function page(items: unknown[], total = items.length, lastPage = 1) {
  return { data: items, meta: { total, last_page: lastPage } };
}

export function signIn(user: Partial<User> = {}) {
  const tenant = { id: 1, name: "Norte" };
  useAuthStore.setState({
    user: { id: 1, name: "Ana", email: "ana@example.com", ...user },
    tenant,
    tenants: [tenant, { id: 2, name: "Sur" }],
    ready: true,
    loading: false,
  });
}

export function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}
