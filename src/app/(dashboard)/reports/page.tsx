"use client";

import { useState } from "react";
import { useAllDeals, usePipelines } from "@/hooks/use-crm";
import { StageChart } from "@/features/deals/components/stage-chart";
import { dealOutcome, formatTotals } from "@/features/deals/metrics";
import { ErrorState, ListSkeleton } from "@/components/common/async-state";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

export default function ReportsPage() {
  const [pipelineId, setPipelineId] = useState<number | null>(null);
  const pipelines = usePipelines();
  const deals = useAllDeals();
  const pipeline =
    pipelines.data?.find((entry) => entry.id === pipelineId) ??
    pipelines.data?.find((entry) => entry.is_default) ??
    pipelines.data?.[0];
  const pipelineDeals =
    deals.data?.items.filter((deal) => deal.pipeline_id === pipeline?.id) ?? [];
  const open = pipelineDeals.filter((deal) => dealOutcome(deal) === "open");
  const won = pipelineDeals.filter((deal) => dealOutcome(deal) === "won");
  const lost = pipelineDeals.filter((deal) => dealOutcome(deal) === "lost");
  const closed = won.length + lost.length;

  return (
    <>
      <PageHeader
        eyebrow="Inteligencia"
        title="Reportes"
        description="Estado actual de las oportunidades de cada pipeline."
        action={
          pipelines.data?.length ? (
            <Select
              aria-label="Pipeline del reporte"
              value={pipeline?.id}
              onChange={(event) => setPipelineId(Number(event.target.value))}
            >
              {pipelines.data.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />
      {pipelines.isError || deals.isError ? (
        <ErrorState
          onRetry={() => {
            void pipelines.refetch();
            void deals.refetch();
          }}
        />
      ) : pipelines.isLoading || deals.isLoading ? (
        <ListSkeleton rows={4} />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Oportunidades abiertas por etapa</CardTitle>
              </CardHeader>
              <CardContent>
                <StageChart deals={open} pipeline={pipeline} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Resultados</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-border divide-y text-sm">
                  {[
                    { label: "Abiertas", items: open },
                    { label: "Ganadas", items: won },
                    { label: "Perdidas", items: lost },
                  ].map(({ label, items }) => (
                    <div
                      className="flex items-center justify-between gap-3 py-3"
                      key={label}
                    >
                      <dt className="font-semibold">
                        {label} ({items.length})
                      </dt>
                      <dd className="font-bold">{formatTotals(items)}</dd>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="font-semibold">Tasa de cierre</dt>
                    <dd className="font-bold">
                      {closed
                        ? `${Math.round((won.length / closed) * 100)}%`
                        : "—"}
                    </dd>
                  </div>
                </dl>
                <p className="text-muted mt-2 text-xs">
                  La tasa de cierre es la proporción de ganadas entre las
                  oportunidades ya cerradas.
                </p>
              </CardContent>
            </Card>
          </div>
          {deals.data && !deals.data.complete ? (
            <p className="text-muted mt-4 text-xs">
              Calculado con las {deals.data.items.length} oportunidades más
              recientes de {deals.data.total}.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
