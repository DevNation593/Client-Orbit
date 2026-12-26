import type { Deal, Pipeline } from "@/types/domain";
import { stageBreakdown } from "../metrics";

export function StageChart({
  pipeline,
  deals,
}: {
  pipeline?: Pipeline;
  deals: Deal[];
}) {
  const stages = pipeline ? stageBreakdown(pipeline, deals) : [];
  const max = Math.max(0, ...stages.map((stage) => stage.count));
  if (!max)
    return (
      <p className="text-muted py-8 text-center text-sm">
        Aún no hay oportunidades en este pipeline.
      </p>
    );
  return (
    <ul className="space-y-3">
      {stages.map((stage) => (
        <li aria-label={`${stage.name}: ${stage.count}`} key={stage.id}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate font-semibold">{stage.name}</span>
            <span className="font-bold">{stage.count}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-slate-100">
            <div
              className="bg-brand h-2 rounded-full"
              style={{ width: `${(stage.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
