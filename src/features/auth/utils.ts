import type { FieldValues, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/lib/api/error";
import type { User } from "@/types/domain";

export function roleLabel(user: User | null) {
  if (user?.role?.name) return user.role.name;
  return user?.is_platform_admin ? "Administrador de la plataforma" : null;
}

export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
) {
  if (!(error instanceof ApiError)) return;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    setError(field as Parameters<typeof setError>[0], {
      type: "server",
      message: messages[0] ?? error.message,
    });
  }
}

/** Reads `next` from a query string, accepting only pages of this app. */
export function safeNextPath(search: string) {
  const next = new URLSearchParams(search).get("next");
  if (!next?.startsWith("/")) return "/";
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return "/";
    if (url.pathname === "/login") return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
