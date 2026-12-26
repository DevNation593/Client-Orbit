"use client";

import { useMemo, useState } from "react";
import { ArrowUpFromLine } from "lucide-react";
import { useCreateImport, useFieldDefinitions } from "@/hooks/use-crm";
import { FileDropzone } from "@/components/common/file-dropzone";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { readTable, type Table } from "../table";
import {
  buildImport,
  importTargets,
  suggestMapping,
  type ImportEntity,
} from "../import-plan";
import type { RecentBatch } from "../use-recent-batches";

const MAX_BYTES = 50 * 1024 * 1024;
const entities: Record<ImportEntity, string> = {
  contacts: "Contactos",
  organizations: "Organizaciones",
  leads: "Leads",
};

export function ImportCard({
  onCreated,
}: {
  onCreated: (batch: RecentBatch) => void;
}) {
  const [entity, setEntity] = useState<ImportEntity>("contacts");
  const [file, setFile] = useState<File | null>(null);
  const [table, setTable] = useState<Table | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Only the columns the user changed; the rest follow the suggestion. */
  const [choices, setChoices] = useState<Record<number, string>>({});
  const fields = useFieldDefinitions(entity);
  const create = useCreateImport();

  const targets = useMemo(
    () => importTargets(entity, fields.data ?? []),
    [entity, fields.data],
  );
  const mapping = useMemo(() => {
    const suggested = suggestMapping(table?.headers ?? [], targets);
    const chosen = new Set(Object.values(choices));
    return suggested.map(
      (target, index) => choices[index] ?? (chosen.has(target) ? "" : target),
    );
  }, [choices, table, targets]);
  const plan = useMemo(
    () => (table ? buildImport(entity, table, mapping, targets) : null),
    [entity, mapping, table, targets],
  );
  const missing = targets.filter(
    (target) => target.required && !mapping.includes(target.value),
  );

  const choose = async (next: File | null) => {
    setFile(next);
    setTable(null);
    setChoices({});
    setProblem(null);
    create.reset();
    if (!next) return;
    if (next.size > MAX_BYTES) {
      setProblem("El archivo supera los 50 MB. Divídelo en partes.");
      return;
    }
    try {
      const read = await readTable(next);
      if (read.headers.some(Boolean) && read.rows.length) setTable(read);
      else
        setProblem(
          "El archivo no tiene datos. La primera fila debe llevar los nombres de las columnas.",
        );
    } catch {
      setProblem(
        "No se pudo leer el archivo. Comprueba que sea un CSV, TXT o XLSX válido.",
      );
    }
  };

  const submit = async () => {
    if (!file || !plan) return;
    const body = new FormData();
    body.append("entity_type", entity);
    body.append(
      "file",
      new File([plan.csv], file.name.replace(/\.[^.]*$/, "") + ".csv", {
        type: "text/csv",
      }),
    );
    // The callbacks of mutate() are dropped if the page is left meanwhile.
    try {
      const batch = await create.mutateAsync(body);
      onCreated({
        kind: "imports",
        id: batch.id,
        title: `${entities[entity]} · ${file.name}`,
        skipped: plan.skipped,
      });
      void choose(null);
    } catch {
      // Shown below through create.error.
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="bg-brand-soft text-brand flex h-10 w-10 items-center justify-center rounded-xl">
            <ArrowUpFromLine size={19} />
          </span>
          <CardTitle>Importar datos</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select
          aria-label="Entidad a importar"
          disabled={create.isPending}
          value={entity}
          onChange={(event) => {
            setEntity(event.target.value as ImportEntity);
            setChoices({});
          }}
        >
          {Object.entries(entities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <FileDropzone
          accept=".csv,.txt,.xlsx"
          disabled={create.isPending}
          file={file}
          inputLabel="Archivo a importar"
          onFile={(next) => void choose(next)}
        />
        {problem ? (
          <p
            className="text-danger rounded-xl bg-rose-50 p-3 text-sm font-medium"
            role="alert"
          >
            {problem}
          </p>
        ) : null}
        {table && plan ? (
          <>
            <div className="border-border divide-border max-h-80 divide-y overflow-y-auto rounded-xl border">
              {table.headers.map((header, index) => {
                const name = header || `Columna ${index + 1}`;
                return (
                  <div
                    className="grid grid-cols-2 items-center gap-3 p-3"
                    key={index}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{name}</p>
                      <p className="text-muted truncate text-xs">
                        {table.rows.find((row) => row[index])?.[index] ??
                          "Sin datos"}
                      </p>
                    </div>
                    <Select
                      aria-label={`Destino de ${name}`}
                      value={mapping[index]}
                      onChange={(event) =>
                        setChoices((current) => ({
                          ...current,
                          [index]: event.target.value,
                        }))
                      }
                    >
                      <option value="">No importar</option>
                      {targets.map((target) => (
                        <option
                          disabled={
                            mapping.includes(target.value) &&
                            mapping[index] !== target.value
                          }
                          key={target.value}
                          value={target.value}
                        >
                          {target.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
            {fields.isError ? (
              <p className="text-muted text-xs">
                No se pudieron cargar los campos personalizados, así que no
                aparecen como destino.
              </p>
            ) : null}
            {missing.length ? (
              <p className="text-warning text-sm font-medium">
                Falta asignar: {missing.map(({ label }) => label).join(", ")}.
              </p>
            ) : null}
            {plan.incomplete.length ? (
              <p className="text-warning text-sm">
                {plan.incomplete.length === 1
                  ? "Se omitirá 1 fila"
                  : `Se omitirán ${plan.incomplete.length} filas`}{" "}
                sin datos obligatorios:{" "}
                {plan.incomplete.slice(0, 10).join(", ")}
                {plan.incomplete.length > 10 ? "…" : "."}
              </p>
            ) : null}
            <p className="text-muted text-xs">
              Cada fila crea un registro nuevo: si importas el mismo archivo dos
              veces, los datos se duplican.
            </p>
          </>
        ) : null}
        <FormError error={create.error} />
        <Button
          className="w-full"
          disabled={
            !plan?.count ||
            missing.length > 0 ||
            fields.isLoading ||
            create.isPending
          }
          onClick={() => void submit()}
        >
          {create.isPending
            ? "Enviando…"
            : plan
              ? `Importar ${plan.count} fila${plan.count === 1 ? "" : "s"}`
              : "Importar"}
        </Button>
      </CardContent>
    </Card>
  );
}
