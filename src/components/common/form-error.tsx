import { ApiError } from "@/lib/api/error";

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const messages =
    error instanceof ApiError
      ? Object.values(error.fieldErrors).flat()
      : ["No se pudieron guardar los cambios. Inténtalo de nuevo."];
  return (
    <p
      className="text-danger rounded-xl bg-rose-50 p-3 text-sm font-medium"
      role="alert"
    >
      {messages.join(" ") || (error as ApiError).message}
    </p>
  );
}
