import { describe, expect, it } from "vitest";
import { safeNextPath } from "./utils";

describe("safeNextPath", () => {
  it("returns the internal page that was requested", () => {
    expect(safeNextPath("?next=%2Fdeals%3Fpipeline%3D3")).toBe(
      "/deals?pipeline=3",
    );
  });

  it.each([
    "",
    "?next=https%3A%2F%2Fevil.example",
    "?next=%2F%2Fevil.example",
    "?next=%2F%5Cevil.example",
    "?next=%2F%09%2Fevil.example",
    "?next=javascript%3Aalert(1)",
    "?next=%2F.%2F%2Fevil.example",
    "?next=%2Flogin",
  ])("falls back to the dashboard for %j", (search) => {
    expect(safeNextPath(search)).toBe("/");
  });
});
