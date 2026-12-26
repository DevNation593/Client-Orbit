"use client";

import { useState, type FormEvent } from "react";
import {
  useCreateField,
  useEntityDefinitions,
  useUpdateField,
} from "@/hooks/use-crm";
import { titleCase } from "@/lib/utils";
import type { CustomFieldType, FieldDefinition } from "@/types/domain";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const fieldTypes: CustomFieldType[] = [
  "text",
  "textarea",
  "number",
  "decimal",
  "currency",
  "email",
  "phone",
  "url",
  "date",
  "datetime",
  "boolean",
  "select",
  "multi_select",
  "user",
  "relation",
  "file",
];

const builtInEntities = [
  "contacts",
  "organizations",
  "leads",
  "deals",
  "tasks",
  "activities",
] as const;

type BuiltInEntityType = (typeof builtInEntities)[number];
type FieldTarget =
  | { kind: "builtin"; entityType: BuiltInEntityType }
  | { kind: "custom"; entityDefinitionId: number };

function initialTarget(
  field: FieldDefinition | undefined,
  entityDefinitionId: number,
): FieldTarget {
  const definitionId = field ? field.entity_definition_id : entityDefinitionId;
  if (definitionId && Number.isInteger(definitionId) && definitionId > 0)
    return { kind: "custom", entityDefinitionId: definitionId };
  return {
    kind: "builtin",
    entityType: (field?.entity_type as BuiltInEntityType) ?? "contacts",
  };
}

export function FieldForm({
  field,
  entityDefinitionId,
  onDone,
}: {
  field?: FieldDefinition;
  /** Custom entity preselected for a new field, when there is one. */
  entityDefinitionId: number;
  onDone: () => void;
}) {
  const [target, setTarget] = useState(() =>
    initialTarget(field, entityDefinitionId),
  );
  const [form, setForm] = useState({
    name: field?.name ?? "",
    label: field?.label ?? "",
    type: field?.type ?? ("text" as CustomFieldType),
    required: field?.required ?? false,
    options: field?.options?.join("\n") ?? "",
  });
  const entities = useEntityDefinitions();
  const create = useCreateField();
  const update = useUpdateField();
  const pending = create.isPending || update.isPending;
  const targetValue =
    target.kind === "builtin"
      ? `builtin:${target.entityType}`
      : `custom:${target.entityDefinitionId}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const editable = {
      label: form.label,
      required: form.required,
      options: ["select", "multi_select"].includes(form.type)
        ? form.options
            .split("\n")
            .map((value) => value.trim())
            .filter(Boolean)
        : undefined,
    };
    if (field) {
      update.mutate({ id: field.id, body: editable }, { onSuccess: onDone });
      return;
    }
    create.mutate(
      {
        ...(target.kind === "builtin"
          ? { entity_type: target.entityType }
          : { entity_definition_id: target.entityDefinitionId }),
        name: form.name,
        type: form.type,
        ...editable,
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div>
        <Label htmlFor="field-entity">Entidad</Label>
        <Select
          disabled={Boolean(field)}
          id="field-entity"
          value={targetValue}
          onChange={(event) => {
            const [kind, rawValue] = event.target.value.split(":");
            if (kind === "custom") {
              const entityDefinitionId = Number(rawValue);
              if (Number.isInteger(entityDefinitionId))
                setTarget({ kind: "custom", entityDefinitionId });
              return;
            }
            if (
              rawValue &&
              (builtInEntities as readonly string[]).includes(rawValue)
            ) {
              setTarget({
                kind: "builtin",
                entityType: rawValue as BuiltInEntityType,
              });
            }
          }}
        >
          <optgroup label="Módulos estándar">
            {builtInEntities.map((entityType) => (
              <option key={entityType} value={`builtin:${entityType}`}>
                {titleCase(entityType)}
              </option>
            ))}
          </optgroup>
          {entities.data?.length ? (
            <optgroup label="Entidades personalizadas">
              {entities.data.map((entity) => (
                <option key={entity.id} value={`custom:${entity.id}`}>
                  {entity.label}
                </option>
              ))}
            </optgroup>
          ) : null}
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="field-name">Nombre interno</Label>
          <Input
            disabled={Boolean(field)}
            id="field-name"
            pattern="[a-z][a-z0-9_]*"
            required
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9_]/g, "_"),
              }))
            }
          />
        </div>
        <div>
          <Label htmlFor="field-label">Etiqueta</Label>
          <Input
            id="field-label"
            required
            value={form.label}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                label: event.target.value,
              }))
            }
          />
        </div>
      </div>
      <div>
        <Label htmlFor="field-type">Tipo</Label>
        <Select
          disabled={Boolean(field)}
          id="field-type"
          value={form.type}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              type: event.target.value as CustomFieldType,
            }))
          }
        >
          {fieldTypes.map((type) => (
            <option key={type} value={type}>
              {titleCase(type)}
            </option>
          ))}
        </Select>
      </div>
      {["select", "multi_select"].includes(form.type) ? (
        <div>
          <Label htmlFor="field-options">
            Opciones{" "}
            <span className="text-muted font-normal">(una por línea)</span>
          </Label>
          <Textarea
            id="field-options"
            required
            value={form.options}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                options: event.target.value,
              }))
            }
          />
        </div>
      ) : null}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          checked={form.required}
          className="text-brand h-4 w-4"
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              required: event.target.checked,
            }))
          }
          type="checkbox"
        />
        Campo obligatorio
      </label>
      {field ? (
        <p className="text-muted text-xs">
          La entidad, el nombre interno y el tipo no se pueden cambiar porque
          los registros ya guardados dependen de ellos.
        </p>
      ) : null}
      <FormError error={create.error ?? update.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={pending} type="submit">
          {pending ? "Guardando…" : field ? "Guardar cambios" : "Crear campo"}
        </Button>
      </div>
    </form>
  );
}
