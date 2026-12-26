"use client";

import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import {
  useAllDeals,
  useCreatePipeline,
  useUpdatePipeline,
} from "@/hooks/use-crm";
import type { Pipeline } from "@/types/domain";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Outcome = "open" | "won" | "lost";

interface StageRow {
  key: string;
  id?: number;
  name: string;
  probability: number;
  color?: string | null;
  outcome: Outcome;
}

const newPipelineStages: StageRow[] = [
  { key: "a", name: "Nuevo", probability: 25, outcome: "open" },
  { key: "b", name: "Contactado", probability: 50, outcome: "open" },
  { key: "c", name: "Propuesta", probability: 75, outcome: "open" },
  { key: "d", name: "Ganado", probability: 100, outcome: "won" },
];

function toRows(pipeline: Pipeline): StageRow[] {
  return [...pipeline.stages]
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      key: String(stage.id),
      id: stage.id,
      name: stage.name,
      probability: stage.probability ?? 0,
      color: stage.color,
      outcome: stage.is_won ? "won" : stage.is_lost ? "lost" : "open",
    }));
}

function toPayload(rows: StageRow[]) {
  return rows.map((row, index) => ({
    id: row.id,
    name: row.name.trim(),
    position: index + 1,
    probability: row.probability,
    color: row.color ?? undefined,
    is_won: row.outcome === "won",
    is_lost: row.outcome === "lost",
  }));
}

export function PipelineForm({
  pipeline,
  isFirst = false,
  onDone,
}: {
  pipeline?: Pipeline;
  isFirst?: boolean;
  onDone: () => void;
}) {
  const [initialRows] = useState(() =>
    pipeline ? toRows(pipeline) : newPipelineStages,
  );
  const [name, setName] = useState(pipeline?.name ?? "");
  const [description, setDescription] = useState(pipeline?.description ?? "");
  const [isDefault, setIsDefault] = useState(pipeline?.is_default ?? isFirst);
  const [rows, setRows] = useState(initialRows);
  const deals = useAllDeals();
  const create = useCreatePipeline();
  const update = useUpdatePipeline();
  const pending = create.isPending || update.isPending;
  const dealsUnknown = deals.isError || deals.data?.complete === false;

  // Removing a stage could orphan its deals, so it needs proof it is empty.
  const canRemove = (row: StageRow) => {
    if (rows.length === 1) return false;
    if (!row.id) return true;
    return (
      deals.data?.complete === true &&
      !deals.data.items.some((deal) => deal.stage_id === row.id)
    );
  };
  const change = (index: number, values: Partial<StageRow>) =>
    setRows((current) =>
      current.map((row, position) =>
        position === index ? { ...row, ...values } : row,
      ),
    );
  const move = (index: number, offset: number) =>
    setRows((current) => {
      const next = [...current];
      const [row] = next.splice(index, 1);
      if (row) next.splice(index + offset, 0, row);
      return next;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const stages = toPayload(rows);
    if (!pipeline) {
      create.mutate(
        { name, description, active: true, is_default: isDefault, stages },
        { onSuccess: onDone },
      );
      return;
    }
    const stagesChanged =
      JSON.stringify(stages) !== JSON.stringify(toPayload(initialRows));
    update.mutate(
      {
        id: pipeline.id,
        body: {
          name,
          description,
          ...(isDefault !== Boolean(pipeline.is_default)
            ? { is_default: isDefault }
            : {}),
          ...(stagesChanged ? { stages } : {}),
        },
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div>
        <Label htmlFor="pipeline-name">Nombre</Label>
        <Input
          id="pipeline-name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="pipeline-description">Descripción</Label>
        <Textarea
          id="pipeline-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Etapas</legend>
        <p className="text-muted mt-1 text-xs">
          Nombre, probabilidad de cierre (%) y resultado de cada etapa.
        </p>
        <ol className="mt-2 space-y-2">
          {rows.map((row, index) => {
            const label = row.name || `etapa ${index + 1}`;
            return (
              <li
                className="border-border flex flex-wrap items-center gap-2 rounded-xl border p-2"
                key={row.key}
              >
                <Input
                  aria-label={`Etapa ${index + 1}`}
                  className="min-w-40 flex-1"
                  placeholder="Nombre de la etapa"
                  required
                  value={row.name}
                  onChange={(event) =>
                    change(index, { name: event.target.value })
                  }
                />
                <Input
                  aria-label={`Probabilidad ${index + 1} (%)`}
                  className="w-20"
                  max={100}
                  min={0}
                  required
                  title="Probabilidad de cierre (%)"
                  type="number"
                  value={row.probability}
                  onChange={(event) =>
                    change(index, { probability: Number(event.target.value) })
                  }
                />
                <Select
                  aria-label={`Resultado ${index + 1}`}
                  className="w-32"
                  value={row.outcome}
                  onChange={(event) =>
                    change(index, { outcome: event.target.value as Outcome })
                  }
                >
                  <option value="open">Abierta</option>
                  <option value="won">Ganada</option>
                  <option value="lost">Perdida</option>
                </Select>
                <div className="flex">
                  <Button
                    aria-label={`Subir ${label}`}
                    disabled={index === 0}
                    size="icon"
                    variant="ghost"
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={15} />
                  </Button>
                  <Button
                    aria-label={`Bajar ${label}`}
                    disabled={index === rows.length - 1}
                    size="icon"
                    variant="ghost"
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={15} />
                  </Button>
                  <Button
                    aria-label={`Quitar ${label}`}
                    disabled={!canRemove(row)}
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      setRows((current) =>
                        current.filter((entry) => entry.key !== row.key),
                      )
                    }
                  >
                    <X size={15} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
        <Button
          className="mt-2"
          size="sm"
          variant="secondary"
          onClick={() =>
            setRows((current) => [
              ...current,
              {
                key: crypto.randomUUID(),
                name: "",
                probability: 0,
                outcome: "open",
              },
            ])
          }
        >
          <Plus size={14} />
          Añadir etapa
        </Button>
        {pipeline ? (
          <p className="text-muted mt-2 text-xs">
            {dealsUnknown
              ? "No se pudo comprobar qué etapas tienen oportunidades, así que no se pueden quitar las existentes."
              : "Las etapas con oportunidades no se pueden quitar: muévelas antes a otra etapa."}
          </p>
        ) : null}
      </fieldset>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          checked={isDefault}
          className="text-brand h-4 w-4"
          disabled={pipeline?.is_default || isFirst}
          type="checkbox"
          onChange={(event) => setIsDefault(event.target.checked)}
        />
        Pipeline predeterminado
      </label>
      <FormError error={create.error ?? update.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={pending} type="submit">
          {pending
            ? "Guardando…"
            : pipeline
              ? "Guardar cambios"
              : "Crear pipeline"}
        </Button>
      </div>
    </form>
  );
}
