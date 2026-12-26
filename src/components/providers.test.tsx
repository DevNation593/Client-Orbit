import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useContacts } from "@/hooks/use-crm";
import { useAuthStore } from "@/lib/auth-store";
import { page, signIn, stubApi } from "@/test/api";
import { AppProviders } from "./providers";

function ContactNames() {
  const contacts = useContacts();
  return (
    <p>{contacts.data?.items.map((item) => item.first_name).join() ?? "—"}</p>
  );
}

function stubTenants() {
  let tenantId = 1;
  stubApi((url, init) => {
    if (url.pathname === "/api/session/tenant") {
      tenantId = (JSON.parse(String(init?.body)) as { tenantId: number })
        .tenantId;
      return { data: {} };
    }
    if (url.pathname.endsWith("/auth/me"))
      return {
        data: {
          user: { id: 1, name: "Ana", email: "ana@example.com" },
          tenant: { id: tenantId, name: "Tenant" },
        },
      };
    if (url.pathname.endsWith("/contacts"))
      return page([
        { id: tenantId, first_name: tenantId === 1 ? "Norte" : "Sur" },
      ]);
    return { data: {} };
  });
}

describe("AppProviders", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("replaces cached records when the active tenant changes", async () => {
    stubTenants();
    signIn();
    render(
      <AppProviders>
        <ContactNames />
      </AppProviders>,
    );
    await screen.findByText("Norte");
    await act(() =>
      useAuthStore.getState().selectTenant({ id: 2, name: "Sur" }),
    );
    expect(await screen.findByText("Sur")).toBeInTheDocument();
  });

  it("does not keep cached records after logging out", async () => {
    stubTenants();
    signIn();
    const view = render(
      <AppProviders>
        <ContactNames />
      </AppProviders>,
    );
    await screen.findByText("Norte");
    view.rerender(<AppProviders>{null}</AppProviders>);
    await act(() => useAuthStore.getState().logout());
    view.rerender(
      <AppProviders>
        <ContactNames />
      </AppProviders>,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    await screen.findByText("Norte");
  });
});
