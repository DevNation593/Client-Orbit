"use client";

import { useUsers } from "@/hooks/use-crm";
import { useWebhookEndpoints } from "@/hooks/use-integrations";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { RuleForm } from "../rule";

interface FieldsProps {
  rule: RuleForm;
  onChange: (values: Partial<RuleForm>) => void;
}

/** The inputs each action type needs to be accepted by the API. */
export function ActionFields(props: FieldsProps) {
  const { rule, onChange } = props;
  if (rule.actionType === "assign_user") return <UserField {...props} />;
  if (rule.actionType === "webhook") return <WebhookField {...props} />;
  if (rule.actionType === "send_email")
    return (
      <div className="space-y-3">
        <div>
          <Input
            aria-label="Destinatario"
            placeholder="Destinatario"
            required
            value={rule.emailTo}
            onChange={(event) => onChange({ emailTo: event.target.value })}
          />
          <p className="text-muted mt-1 text-xs">
            Un correo, o field:email para usar el del contacto o lead que activó
            la regla.
          </p>
        </div>
        <Input
          aria-label="Asunto"
          placeholder="Asunto"
          required
          value={rule.emailSubject}
          onChange={(event) => onChange({ emailSubject: event.target.value })}
        />
        <Textarea
          aria-label="Mensaje"
          placeholder="Mensaje"
          required
          value={rule.emailBody}
          onChange={(event) => onChange({ emailBody: event.target.value })}
        />
      </div>
    );
  return (
    <Input
      aria-label="Título de la tarea"
      placeholder="Título de la tarea"
      required
      value={rule.taskTitle}
      onChange={(event) => onChange({ taskTitle: event.target.value })}
    />
  );
}

function UserField({ rule, onChange }: FieldsProps) {
  const users = useUsers({ page: 1, per_page: 100 });
  return (
    <TargetSelect
      failed={users.isError}
      label="Responsable"
      options={users.data?.items.map(({ user }) => user) ?? []}
      value={rule.userId}
      onChange={(userId) => onChange({ userId })}
    />
  );
}

function WebhookField({ rule, onChange }: FieldsProps) {
  const endpoints = useWebhookEndpoints();
  return (
    <TargetSelect
      failed={endpoints.isError}
      label="Webhook"
      options={endpoints.data ?? []}
      value={rule.endpointId}
      onChange={(endpointId) => onChange({ endpointId })}
    />
  );
}

function TargetSelect({
  label,
  options,
  value,
  failed,
  onChange,
}: {
  label: string;
  options: { id: number; name: string }[];
  value: string;
  failed: boolean;
  onChange: (value: string) => void;
}) {
  const known = options.some((option) => String(option.id) === value);
  return (
    <>
      <Select
        aria-label={label}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Selecciona una opción</option>
        {value && !known ? <option value={value}>#{value}</option> : null}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </Select>
      {failed ? (
        <p className="text-danger mt-1 text-xs">
          No se pudo cargar la lista. Puede que no tengas permiso para verla.
        </p>
      ) : null}
    </>
  );
}
