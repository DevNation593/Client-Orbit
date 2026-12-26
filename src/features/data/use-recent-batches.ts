import { useState } from "react";

export interface RecentBatch {
  kind: "imports" | "exports";
  id: number;
  title: string;
  /** Rows of the file that were not sent; see `sourceRow`. */
  skipped?: number[];
}

const LIMIT = 5;

/**
 * The API has no endpoint listing past operations, so the browser remembers
 * the latest ones of this user in this workspace.
 */
export function useRecentBatches(scope: string) {
  const key = `crm:batches:${scope}`;
  const [batches, setBatches] = useState(() => read(key));
  const change = (update: (current: RecentBatch[]) => RecentBatch[]) => {
    // Stored here and not in an effect: the answer to a request may arrive
    // after leaving the page.
    try {
      localStorage.setItem(key, JSON.stringify(update(read(key))));
    } catch {
      // Without storage they are only kept while the page is open.
    }
    setBatches(update);
  };
  return {
    batches,
    add: (batch: RecentBatch) =>
      change((current) => [batch, ...current].slice(0, LIMIT)),
    remove: ({ kind, id }: RecentBatch) =>
      change((current) =>
        current.filter((entry) => entry.kind !== kind || entry.id !== id),
      ),
  };
}

function read(key: string): RecentBatch[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? (stored as RecentBatch[]) : [];
  } catch {
    return [];
  }
}
