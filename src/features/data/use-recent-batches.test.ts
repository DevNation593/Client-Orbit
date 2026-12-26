import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { useRecentBatches } from "./use-recent-batches";

beforeEach(() => localStorage.clear());

it("keeps both operations when they are accepted at the same time", () => {
  const { result } = renderHook(() => useRecentBatches("1:1"));
  const { add } = result.current;
  act(() => {
    add({ kind: "imports", id: 1, title: "a" });
    add({ kind: "exports", id: 1, title: "b" });
  });
  expect(result.current.batches.map(({ title }) => title)).toEqual(["b", "a"]);
  const later = renderHook(() => useRecentBatches("1:1"));
  expect(later.result.current.batches).toHaveLength(2);
  const other = renderHook(() => useRecentBatches("2:1"));
  expect(other.result.current.batches).toEqual([]);
});
