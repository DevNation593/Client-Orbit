import type { Deal, Pipeline } from "@/types/domain";
import { formatCurrency } from "@/lib/utils";

export type DealOutcome = "open" | "won" | "lost";

export function dealOutcome(deal: Deal): DealOutcome {
  if (deal.status === "won" || deal.stage?.is_won) return "won";
  if (deal.status === "lost" || deal.stage?.is_lost) return "lost";
  return "open";
}

export function stageBreakdown(pipeline: Pipeline, deals: Deal[]) {
  return [...pipeline.stages]
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      id: stage.id,
      name: stage.name,
      count: deals.filter(
        (deal) =>
          deal.pipeline_id === pipeline.id && deal.stage_id === stage.id,
      ).length,
    }));
}

/** Totals are kept per currency because there is no exchange rate to add them. */
export function formatTotals(deals: Deal[]) {
  const totals = new Map<string, number>();
  for (const deal of deals)
    totals.set(
      deal.currency,
      (totals.get(deal.currency) ?? 0) + Number(deal.value),
    );
  if (!totals.size) return formatCurrency(0);
  return [...totals]
    .map(([currency, total]) => formatCurrency(total, currency))
    .join(" · ");
}
