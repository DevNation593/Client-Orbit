"use client";

import Link from "next/link";
import { GitBranch, Plus } from "lucide-react";
import { useState } from "react";
import { useDeletePipeline, usePipelines } from "@/hooks/use-crm";
import { PipelineForm } from "@/features/pipelines/components/pipeline-form";
import type { Pipeline } from "@/types/domain";
import { Can } from "@/components/common/can";
import { RecordActions } from "@/components/common/record-actions";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, EmptyState } from "@/components/common/async-state";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export default function PipelinesPage() {
  const [editing, setEditing] = useState<Pipeline | "new" | null>(null);
  const [removeId, setRemoveId] = useState<number | null>(null);
  const pipelines = usePipelines();
  const remove = useDeletePipeline();
  return (
    <>
      <PageHeader
        eyebrow="Ingresos"
        title="Pipelines"
        description="Configura etapas dinámicas para distintos procesos comerciales o industriales."
        action={
          <Can permission="pipelines.manage">
            <Button onClick={() => setEditing("new")}>
              <Plus size={16} />
              Nuevo pipeline
            </Button>
          </Can>
        }
      />
      {pipelines.isError ? (
        <ErrorState onRetry={() => void pipelines.refetch()} />
      ) : pipelines.data?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {pipelines.data.map((pipeline) => (
            <Card key={pipeline.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <span className="bg-brand-soft text-brand flex h-11 w-11 items-center justify-center rounded-2xl">
                    <GitBranch size={21} />
                  </span>
                  <RecordActions
                    label={pipeline.name}
                    onEdit={() => setEditing(pipeline)}
                    onRemove={() => setRemoveId(pipeline.id)}
                    permission="pipelines.manage"
                  />
                </div>
                <div className="mt-5 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">{pipeline.name}</h2>
                    <p className="text-muted mt-1 text-sm">
                      {pipeline.description ?? "Sin descripción"}
                    </p>
                  </div>
                  {pipeline.is_default ? (
                    <span className="text-success rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold">
                      Predeterminado
                    </span>
                  ) : null}
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {[...pipeline.stages]
                    .sort((a, b) => a.position - b.position)
                    .map((stage) => (
                      <span
                        className="border-border bg-surface-subtle rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                        key={stage.id}
                      >
                        {stage.name}
                      </span>
                    ))}
                </div>
                <Link
                  className="text-brand hover:text-brand-strong mt-5 inline-flex text-sm font-bold"
                  href={`/deals?pipeline=${pipeline.id}`}
                >
                  Ver oportunidades →
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          action={
            <Can permission="pipelines.manage">
              <Button onClick={() => setEditing("new")}>
                <Plus size={16} />
                Crear pipeline
              </Button>
            </Can>
          }
          description="Los pipelines controlan las etapas que aparecen en el tablero de oportunidades."
          title="No hay pipelines"
        />
      )}
      <ConfirmDialog
        description="Se eliminará el pipeline y sus etapas. Las oportunidades existentes deben reubicarse antes de continuar."
        loading={remove.isPending}
        onClose={() => setRemoveId(null)}
        onConfirm={() => {
          if (removeId)
            void remove.mutateAsync(removeId).then(() => setRemoveId(null));
        }}
        open={removeId !== null}
        title="Eliminar pipeline"
      />
      <Dialog
        className="max-w-2xl"
        description="Las etapas se guardan en el backend y se muestran dinámicamente en el tablero."
        onClose={() => setEditing(null)}
        open={editing !== null}
        title={editing === "new" ? "Crear pipeline" : "Editar pipeline"}
      >
        <PipelineForm
          isFirst={editing === "new" && !pipelines.data?.length}
          onDone={() => setEditing(null)}
          pipeline={editing === "new" || !editing ? undefined : editing}
        />
      </Dialog>
    </>
  );
}
