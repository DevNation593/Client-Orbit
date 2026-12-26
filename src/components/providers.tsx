"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthStore } from "@/lib/auth-store";

export function AppProviders({ children }: Readonly<{ children: ReactNode }>) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const clear = useAuthStore((state) => state.clear);

  useEffect(() => {
    void bootstrap();
    // Query keys do not include the tenant, so records from the previous
    // session must go before the new one renders.
    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (!previous.user) return;
      if (!state.user) queryClient.clear();
      else if (
        state.user.id !== previous.user.id ||
        state.tenant?.id !== previous.tenant?.id
      )
        void queryClient.resetQueries();
    });
    const handleUnauthorized = () => {
      clear();
    };
    window.addEventListener("crm:unauthorized", handleUnauthorized);
    return () => {
      unsubscribe();
      window.removeEventListener("crm:unauthorized", handleUnauthorized);
    };
  }, [bootstrap, clear, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
