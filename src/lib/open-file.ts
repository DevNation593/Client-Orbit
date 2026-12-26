import { ApiError } from "@/lib/api/error";
import type { FileRecord } from "@/types/domain";

/**
 * Depending on its storage disk, the API answers with a temporary URL (S3) or
 * with the file itself (local disk).
 */
export async function openFile({
  id,
  filename,
}: Pick<FileRecord, "id" | "filename">) {
  const response = await fetch(`/api/backend/files/${id}/download`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok)
    throw ApiError.fromPayload(
      await response.json().catch(() => undefined),
      response.status,
    );
  if (response.headers.get("content-type")?.includes("application/json")) {
    const file = response.clone();
    const payload = (await response.json().catch(() => undefined)) as
      { data?: { url?: string } } | undefined;
    if (payload?.data?.url) {
      window.open(payload.data.url, "_blank", "noopener,noreferrer");
      return;
    }
    return save(await file.blob(), filename);
  }
  save(await response.blob(), filename);
}

function save(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
