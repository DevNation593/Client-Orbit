"use client";

import { useState, type FormEvent } from "react";
import { Zap } from "lucide-react";
import { useCreateAutomation, useUpdateAutomation } from "@/hooks/use-crm";
import type { Automation } from "@/types/domain";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ActionFields } from "./action-fields";
import { configFrom, emptyRule, hiddenParts, ruleFrom } from "../rule";

const eventLabels: Record<string, string> = {
  "contact.created": "Cuando se crea un contacto",
  "lead.created": "Cuando se crea un lead",
  "deal.stage_changed": "Cuando cambia una oportunidad",
  "task.completed": "Cuando se completa una tarea",
};

const operatorLabels: Record<string, string> = {
  eq: "es igual a",
  neq: "es distinto de",
  gt: "es mayor que",
  gte: "es mayor o igual que",
  lt: "es menor que",
  lte: "es menor o igual que",
  contains: "contiene",
  starts_with: "empieza por",
  is_null: "está vacío",
  not_null: "no está vacío",
};

const actionLabels: Record<string, string> = {
  create_task: "Crear tarea",
  assign_user: "Asignar responsable",
  send_email: "Enviar correo",
  webhook: "Llamar a un webhook",
};

export function AutomationForm({
  automation,
  onDone,
}: {
  automation?: Automation;
  onDone: () => void;
}) {
  const [initialRule] = useState(() =>
    automation ? ruleFrom(automation) : emptyRule,
  );
  const [name, setName] = useState(automation?.name ?? "");
  const [rule, setRule] = useState(initialRule);
  const create = useCreateAutomation();
  const update = useUpdateAutomation();
  const pending = create.isPending || update.isPending;
  const hidden = automation ? hiddenParts(automation) : 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!automation) {
      create.mutate(
        {
          name,
          event_type: rule.eventType,
          active: true,
          version: 1,
          config: configFrom(rule),
        },
        { onSuccess: onDone },
      );
      return;
    }
    const ruleChanged = JSON.stringify(rule) !== JSON.stringify(initialRule);
    update.mutate(
      {
        id: automation.id,
        // The API validates the whole record on every update.
        body: {
          name,
          event_type: rule.eventType,
          config: ruleChanged
            ? configFrom(rule, automation.config)
            : automation.config,
        },
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form className="space-y-5" onSubmit={submit}>
      <div>
        <Label htmlFor="automation-name">Nombre</Label>
        <Input
          id="automation-name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <BuilderStep icon={<Zap size={16} />} label="Trigger">
        <Select
          aria-label="Evento"
          value={rule.eventType}
          onChange={(event) =>
            setRule((current) => ({
              ...current,
              eventType: event.target.value,
            }))
          }
        >
          <Options labels={eventLabels} selected={rule.eventType} />
        </Select>
      </BuilderStep>
      <BuilderStep
        icon={<span className="font-bold">SI</span>}
        label="Condición (opcional)"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            aria-label="Campo de la condición"
            placeholder="Campo, p. ej. score"
            value={rule.conditionField}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                conditionField: event.target.value,
              }))
            }
          />
          <Select
            aria-label="Operador"
            value={rule.conditionOperator}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                conditionOperator: event.target.value,
              }))
            }
          >
            <Options
              labels={operatorLabels}
              selected={rule.conditionOperator}
            />
          </Select>
          <Input
            aria-label="Valor de la condición"
            disabled={rule.conditionOperator.endsWith("_null")}
            placeholder="Valor"
            value={rule.conditionValue}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                conditionValue: event.target.value,
              }))
            }
          />
        </div>
      </BuilderStep>
      <BuilderStep icon={<span className="font-bold">→</span>} label="Acción">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            aria-label="Tipo de acción"
            value={rule.actionType}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                actionType: event.target.value,
              }))
            }
          >
            <Options labels={actionLabels} selected={rule.actionType} />
          </Select>
          <div>
            <ActionFields
              onChange={(values) =>
                setRule((current) => ({ ...current, ...values }))
              }
              rule={rule}
            />
          </div>
        </div>
      </BuilderStep>
      {hidden ? (
        <p className="text-muted text-xs">
          Condiciones o acciones adicionales que no se pueden editar aquí:{" "}
          {hidden}. Se conservarán sin cambios.
        </p>
      ) : null}
      <FormError error={create.error ?? update.error} />
      <div className="border-border flex justify-end gap-2 border-t pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={pending} type="submit">
          {pending
            ? "Guardando…"
            : automation
              ? "Guardar cambios"
              : "Guardar automatización"}
        </Button>
      </div>
    </form>
  );
}

/** Keeps a stored value selectable even if this version does not know it. */
function Options({
  labels,
  selected,
}: {
  labels: Record<string, string>;
  selected: string;
}) {
  return (
    <>
      {selected in labels ? null : <option value={selected}>{selected}</option>}
      {Object.entries(labels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  );
}

function BuilderStep({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-border flex gap-3 rounded-2xl border p-4">
      <span className="bg-brand-soft text-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-muted mb-2 text-xs font-bold tracking-wide uppercase">
          {label}
        </p>
        {children}
      </div>
    </div>
  );
}
