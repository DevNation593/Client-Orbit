import { crmApi } from "@/lib/api/resources";

/** The API answers with a temporary storage URL, not with the file itself. */
export async function openFile(id: number) {
  const { url } = await crmApi.files.download(id);
  window.open(url, "_blank", "noopener,noreferrer");
}
