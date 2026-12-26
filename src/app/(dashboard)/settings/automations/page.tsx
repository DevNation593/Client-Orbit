"use client";

import { useState } from "react";
import { Bot, Plus, Zap } from "lucide-react";
import {
  useAutomations,
  useDeleteAutomation,
  useUpdateAutomation,
} from "@/hooks/use-crm";
import { formatDate, titleCase } from "@/lib/utils";
import { AutomationForm } from "@/features/automations/components/automation-form";
import type { Automation } from "@/types/domain";
import { Can } from "@/components/common/can";
import { FormError } from "@/components/common/form-error";
import { RecordActions } from "@/components/common/record-actions";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, EmptyState } from "@/components/common/async-state";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export default function AutomationsPage() {
  const [editing, setEditing] = useState<Automation | "new" | null>(null);
  const [removeId, setRemoveId] = useState<number | null>(null);
  const automations = useAutomations();
  const update = useUpdateAutomation();
  const remove = useDeleteAutomation();
  return (
    <>
      <PageHeader
        eyebrow="Operación inteligente"
        title="Automatizaciones"
        description="Construye reglas declarativas; Laravel será quien las valide y ejecute."
        action={
          <Can permission="automations.manage">
            <Button onClick={() => setEditing("new")}>
              <Plus size={16} />
              Nueva automatización
            </Button>
          </Can>
        }
      />
      {update.isError ? (
        <div className="mb-4">
          <FormError error={update.error} />
        </div>
      ) : null}
      {automations.isError ? (
        <ErrorState onRetry={() => void automations.refetch()} />
      ) : automations.data?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {automations.data.map((automation) => (
            <Card key={automation.id}>
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <span className="bg-brand-soft text-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                    <Bot size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-bold">{automation.name}</h2>
                        <p className="text-muted mt-1 text-xs">
                          Cuando: {titleCase(automation.event_type)}
                        </p>
                      </div>
                      <RecordActions
                        label={automation.name}
                        onEdit={() => setEditing(automation)}
                        onRemove={() => setRemoveId(automation.id)}
                        permission="automations.manage"
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <StatusBadge
                        value={automation.active ? "active" : "inactive"}
                        label={automation.active ? "Activa" : "Pausada"}
                      />
                      <span className="text-muted text-xs">
                        v{automation.version ?? 1} ·{" "}
                        {automation.runs_count ?? 0} ejecuciones
                      </span>
                      <Can permission="automations.manage">
                        <Button
                          aria-label={`${automation.active ? "Pausar" : "Activar"} ${automation.name}`}
                          className="ml-auto"
                          disabled={update.isPending}
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            update.mutate({
                              id: automation.id,
                              // The API validates the whole record on every update.
                              body: {
                                name: automation.name,
                                event_type: automation.event_type,
                                config: automation.config,
                                active: !automation.active,
                              },
                            })
                          }
                        >
                          {automation.active ? "Pausar" : "Activar"}
                        </Button>
                      </Can>
                    </div>
                    <div className="bg-surface-subtle text-muted mt-4 flex items-center gap-2 rounded-xl p-3 text-xs">
                      <Zap className="text-brand" size={14} />
                      {Array.isArray(automation.config.actions)
                        ? `${automation.config.actions.length} acción(es) configurada(s)`
                        : "Configuración lista"}
                      <span className="ml-auto">
                        {formatDate(automation.updated_at)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          action={
            <Can permission="automations.manage">
              <Button onClick={() => setEditing("new")}>
                <Plus size={16} />
                Crear automatización
              </Button>
            </Can>
          }
          description="Conecta triggers, condiciones y acciones para escalar tu operación."
          title="No hay automatizaciones"
        />
      )}
      <ConfirmDialog
        description="Se eliminará esta automatización. Las ejecuciones ya completadas no se modificarán."
        loading={remove.isPending}
        onClose={() => setRemoveId(null)}
        onConfirm={() => {
          if (removeId)
            void remove.mutateAsync(removeId).then(() => setRemoveId(null));
        }}
        open={removeId !== null}
        title="Eliminar automatización"
      />
      <Dialog
        className="max-w-2xl"
        description="El frontend construye la definición; el backend la valida y ejecuta."
        onClose={() => setEditing(null)}
        open={editing !== null}
        title={
          editing === "new" ? "Crear automatización" : "Editar automatización"
        }
      >
        <AutomationForm
          automation={editing === "new" || !editing ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      </Dialog>
    </>
  );
}
