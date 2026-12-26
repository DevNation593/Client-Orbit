"use client";

import { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, X } from "lucide-react";
import { useExportBatch, useImportBatch } from "@/hooks/use-crm";
import { crmApi } from "@/lib/api/resources";
import { ApiError } from "@/lib/api/error";
import type { ImportBatch } from "@/types/domain";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { sourceRow } from "../import-plan";
import type { RecentBatch } from "../use-recent-batches";

const statusLabels: Record<string, string> = {
  queued: "En cola",
  processing: "Procesando",
  completed: "Terminada",
  failed: "Fallida",
};

export function RecentBatches({
  batches,
  onRemove,
}: {
  batches: RecentBatch[];
  onRemove: (batch: RecentBatch) => void;
}) {
  if (!batches.length) return null;
  return (
    <Card aria-label="Operaciones recientes" className="mt-6" role="region">
      <CardHeader>
        <CardTitle>Operaciones recientes</CardTitle>
      </CardHeader>
      <CardContent className="divide-border divide-y p-0">
        {batches.map((batch) => {
          const Item = batch.kind === "imports" ? ImportItem : ExportItem;
          return (
            <Item
              batch={batch}
              key={`${batch.kind}-${batch.id}`}
              onRemove={() => onRemove(batch)}
            />
          );
        })}
      </CardContent>
    </Card>
  );
}

interface ItemProps {
  batch: RecentBatch;
  onRemove: () => void;
}

function ImportItem({ batch, onRemove }: ItemProps) {
  const query = useImportBatch(batch.id);
  const client = useQueryClient();
  const entity = query.data?.entity_type;
  const completed = query.data?.status === "completed";
  useEffect(() => {
    if (completed && entity)
      void client.invalidateQueries({ queryKey: [entity] });
  }, [client, completed, entity]);
  return (
    <Item
      error={query.error}
      failure={query.data?.error}
      name={`Importación de ${batch.title}`}
      onRemove={onRemove}
      onRetry={() => void query.refetch()}
      status={query.data?.status}
    >
      {query.data?.summary ? (
        <ImportSummary
          skipped={batch.skipped ?? []}
          summary={query.data.summary}
        />
      ) : null}
    </Item>
  );
}

function ImportSummary({
  summary: { processed, failed, errors },
  skipped,
}: {
  summary: NonNullable<ImportBatch["summary"]>;
  skipped: number[];
}) {
  return (
    <>
      <p className="text-sm">
        {processed === 1
          ? "1 registro creado"
          : `${processed} registros creados`}
        {failed
          ? ` · ${failed} ${failed === 1 ? "fila" : "filas"} con error`
          : ""}
      </p>
      {errors.length ? (
        <ul className="border-border divide-border mt-2 max-h-64 divide-y overflow-y-auto rounded-xl border text-sm">
          {errors.map(({ row, message }) => (
            <li className="flex gap-3 px-3 py-2" key={row}>
              <span className="shrink-0 font-bold">
                Fila {sourceRow(row, skipped)}
              </span>
              <span className="text-muted min-w-0 break-words">
                {readable(message)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {failed > errors.length ? (
        <p className="text-muted mt-1 text-xs">
          Se muestran los primeros {errors.length} errores.
        </p>
      ) : null}
    </>
  );
}

/** The API reports the raw exception, which may be a whole SQL statement. */
function readable(message: string) {
  return message.includes("SQLSTATE")
    ? "La base de datos rechazó la fila. Revisa que no falte un dato y que los números y textos tengan un formato y tamaño válidos."
    : message;
}

function ExportItem({ batch, onRemove }: ItemProps) {
  const query = useExportBatch(batch.id);
  const download = useMutation({
    // Links expire after ten minutes, so ask for a new one every time.
    mutationFn: async () => {
      const { download_url: url } = await crmApi.exports.get(batch.id);
      if (!url) throw new Error("Missing download link");
      window.open(url, "_blank", "noopener,noreferrer");
    },
  });
  const rows = query.data?.row_count ?? 0;
  return (
    <Item
      error={query.error}
      failure={query.data?.error}
      name={`Exportación de ${batch.title}`}
      onRemove={onRemove}
      onRetry={() => void query.refetch()}
      status={query.data?.status}
    >
      {query.data?.status === "completed" ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>{rows === 1 ? "1 registro" : `${rows} registros`}</span>
          {query.data.download_url ? (
            <Button
              disabled={download.isPending}
              size="sm"
              variant="secondary"
              onClick={() => download.mutate()}
            >
              <Download size={14} />
              Descargar CSV
            </Button>
          ) : (
            <span className="text-muted">
              El archivo está generado, pero el servidor no ofrece un enlace
              para descargarlo.
            </span>
          )}
          {download.isError ? (
            <span className="text-danger" role="alert">
              No se pudo obtener el enlace. Inténtalo de nuevo.
            </span>
          ) : null}
        </div>
      ) : null}
    </Item>
  );
}

function Item({
  name,
  status,
  failure,
  error,
  onRetry,
  onRemove,
  children,
}: {
  name: string;
  status?: string;
  failure?: string | null;
  error: unknown;
  onRetry: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const gone = error instanceof ApiError && error.status === 404;
  return (
    <div className="px-5 py-4">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{name}</p>
        {status ? (
          <StatusBadge label={statusLabels[status]} value={status} />
        ) : null}
        <Button
          aria-label={`Quitar ${name} de la lista`}
          size="icon"
          variant="ghost"
          onClick={onRemove}
        >
          <X size={15} />
        </Button>
      </div>
      {gone ? (
        <p className="text-muted text-sm">Esta operación ya no existe.</p>
      ) : error ? (
        <p className="text-danger text-sm">
          No se pudo consultar el estado.{" "}
          <button
            className="font-bold underline"
            onClick={onRetry}
            type="button"
          >
            Reintentar
          </button>
        </p>
      ) : null}
      {status === "failed" ? (
        <p className="text-danger text-sm">
          No se pudo completar{failure ? `: ${readable(failure)}` : "."}
        </p>
      ) : null}
      {children}
    </div>
  );
}
