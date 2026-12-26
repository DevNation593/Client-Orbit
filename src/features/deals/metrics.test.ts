import { describe, expect, it } from "vitest";
import type { Deal, Pipeline } from "@/types/domain";
import { dealOutcome, formatTotals, stageBreakdown } from "./metrics";

const pipeline: Pipeline = {
  id: 1,
  name: "Ventas",
  stages: [
    { id: 11, pipeline_id: 1, name: "Propuesta", position: 2 },
    { id: 10, pipeline_id: 1, name: "Nuevo", position: 1 },
  ],
};
const deal = (values: Partial<Deal>): Deal => ({
  id: 1,
  name: "Negocio",
  pipeline_id: 1,
  stage_id: 10,
  value: 100,
  currency: "USD",
  ...values,
});

describe("deal metrics", () => {
  it("reads the outcome from the status or the stage", () => {
    expect(dealOutcome(deal({}))).toBe("open");
    expect(dealOutcome(deal({ status: "won" }))).toBe("won");
    expect(
      dealOutcome(deal({ stage: { ...pipeline.stages[0]!, is_lost: true } })),
    ).toBe("lost");
  });

  it("counts deals per stage in pipeline order", () => {
    const rows = stageBreakdown(pipeline, [
      deal({}),
      deal({ stage_id: 11 }),
      deal({ stage_id: 11 }),
      deal({ pipeline_id: 2, stage_id: 10 }),
    ]);
    expect(rows.map((row) => [row.name, row.count])).toEqual([
      ["Nuevo", 1],
      ["Propuesta", 2],
    ]);
  });

  it("never adds different currencies together", () => {
    const text = formatTotals([
      deal({ value: 100 }),
      deal({ value: "50" as unknown as number }),
      deal({ value: 70, currency: "EUR" }),
    ]);
    expect(text).toContain("150");
    expect(text).toContain("70");
    expect(text).not.toContain("220");
  });
});
