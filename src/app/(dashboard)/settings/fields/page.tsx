"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import {
  useDeleteField,
  useEntityDefinitions,
  useFieldDefinitions,
} from "@/hooks/use-crm";
import { titleCase } from "@/lib/utils";
import type { FieldDefinition } from "@/types/domain";
import { FieldForm } from "@/features/fields/components/field-form";
import { Can } from "@/components/common/can";
import { RecordActions } from "@/components/common/record-actions";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/async-state";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export default function CustomFieldsPage() {
  const searchParams = useSearchParams();
  const requestedDefinitionId = Number(
    searchParams.get("entity_definition_id"),
  );
  const [editing, setEditing] = useState<FieldDefinition | "new" | null>(null);
  const [removeId, setRemoveId] = useState<number | null>(null);
  const fields = useFieldDefinitions();
  const entities = useEntityDefinitions();
  const remove = useDeleteField();
  const columns: DataTableColumn<FieldDefinition>[] = [
    {
      key: "label",
      header: "Campo",
      render: (field) => (
        <div>
          <p className="font-bold">{field.label}</p>
          <p className="text-muted mt-0.5 text-xs">{field.name}</p>
        </div>
      ),
    },
    {
      key: "entity",
      header: "Entidad",
      render: (field) => {
        const customEntity = field.entity_definition_id
          ? entities.data?.find(
              (entity) => entity.id === field.entity_definition_id,
            )
          : undefined;
        const label = customEntity?.label
          ? customEntity.label
          : field.entity_type
            ? titleCase(field.entity_type)
            : field.entity_definition_id
              ? `Entidad #${field.entity_definition_id}`
              : "Sin entidad";
        return <span className="font-semibold">{label}</span>;
      },
    },
    {
      key: "type",
      header: "Tipo",
      render: (field) => (
        <span className="bg-brand-soft text-brand-strong rounded-lg px-2 py-1 text-xs font-semibold">
          {titleCase(field.type)}
        </span>
      ),
    },
    {
      key: "required",
      header: "Requerido",
      render: (field) =>
        field.required ? (
          <span className="text-success">Sí</span>
        ) : (
          <span className="text-muted">No</span>
        ),
    },
    {
      key: "actions",
      header: "",
      className: "w-28",
      render: (field) => (
        <RecordActions
          label={field.label}
          onEdit={() => setEditing(field)}
          onRemove={() => setRemoveId(field.id)}
          permission="custom_fields.manage"
        />
      ),
    },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Diseño flexible"
        title="Campos personalizados"
        description="Define la información que cada entidad necesita y úsala en formularios dinámicos."
        action={
          <Can permission="custom_fields.manage">
            <Button onClick={() => setEditing("new")}>
              <Plus size={16} />
              Nuevo campo
            </Button>
          </Can>
        }
      />
      {fields.isError ? (
        <ErrorState onRetry={() => void fields.refetch()} />
      ) : (
        <DataTable
          preferenceKey="field-definitions"
          columns={columns}
          emptyDescription="Crea campos para adaptar los módulos a tu proceso."
          emptyTitle="No hay campos personalizados"
          getRowKey={(field) => field.id}
          loading={fields.isLoading}
          rows={fields.data ?? []}
        />
      )}
      <ConfirmDialog
        description="Se eliminará la definición del campo. Los valores existentes podrían dejar de mostrarse."
        loading={remove.isPending}
        onClose={() => setRemoveId(null)}
        onConfirm={() => {
          if (removeId)
            void remove.mutateAsync(removeId).then(() => setRemoveId(null));
        }}
        open={removeId !== null}
        title="Eliminar campo"
      />
      <Dialog
        description="Los campos se renderizarán automáticamente en formularios y detalles."
        onClose={() => setEditing(null)}
        open={editing !== null}
        title={editing === "new" ? "Crear campo personalizado" : "Editar campo"}
      >
        <FieldForm
          entityDefinitionId={requestedDefinitionId}
          field={editing === "new" || !editing ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      </Dialog>
    </>
  );
}
