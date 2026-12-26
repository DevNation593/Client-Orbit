"use client";

import { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { useDeleteRole, useRoles, useUsers } from "@/hooks/use-crm";
import { ApiError } from "@/lib/api/error";
import type { Role } from "@/types/domain";
import { ErrorState } from "@/components/common/async-state";
import { Can } from "@/components/common/can";
import { FormError } from "@/components/common/form-error";
import { RecordActions } from "@/components/common/record-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { RoleForm } from "./role-form";

export function RolesCard() {
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const [removing, setRemoving] = useState<Role | null>(null);
  const roles = useRoles();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Roles</CardTitle>
        <Can permission="roles.manage">
          <Button
            disabled={!roles.data}
            size="sm"
            variant="secondary"
            onClick={() => setEditing("new")}
          >
            <Plus size={14} />
            Nuevo rol
          </Button>
        </Can>
      </CardHeader>
      <CardContent className="space-y-3">
        {roles.error instanceof ApiError && roles.error.isForbidden ? (
          <p className="text-muted text-sm">
            No tienes permiso para ver ni asignar roles.
          </p>
        ) : roles.isError ? (
          <ErrorState onRetry={() => void roles.refetch()} />
        ) : null}
        {roles.data?.map((role) => (
          <div
            className="border-border flex items-start justify-between gap-2 rounded-xl border p-3"
            key={role.id}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-brand shrink-0" size={16} />
                <p className="font-semibold">{role.name}</p>
              </div>
              {role.description ? (
                <p className="text-muted mt-1 text-xs">{role.description}</p>
              ) : null}
              <p className="text-muted mt-1 text-xs">
                {role.permissions?.length ?? 0} permisos
                {role.is_system ? " · rol del sistema, no editable" : ""}
              </p>
            </div>
            {role.is_system ? null : (
              <RecordActions
                label={role.name}
                onEdit={() => setEditing(role)}
                onRemove={() => setRemoving(role)}
                permission="roles.manage"
              />
            )}
          </div>
        ))}
      </CardContent>
      <Dialog
        className="max-w-2xl"
        description="Los cambios afectan a todas las personas que tengan este rol."
        onClose={() => setEditing(null)}
        open={editing !== null}
        title={editing === "new" ? "Crear rol" : "Editar rol"}
      >
        <RoleForm
          onDone={() => setEditing(null)}
          role={editing === "new" || !editing ? undefined : editing}
          roles={roles.data ?? []}
        />
      </Dialog>
      <Dialog
        onClose={() => setRemoving(null)}
        open={removing !== null}
        title="Eliminar rol"
      >
        {removing ? (
          <RemoveRole onDone={() => setRemoving(null)} role={removing} />
        ) : null}
      </Dialog>
    </Card>
  );
}

/** Deleting a role leaves its members without any access, so it is blocked. */
function RemoveRole({ role, onDone }: { role: Role; onDone: () => void }) {
  const users = useUsers({ page: 1, per_page: 100 });
  const remove = useDeleteRole();
  const members =
    users.data?.items.filter(
      (membership) => (membership.role?.id ?? membership.role_id) === role.id,
    ).length ?? 0;
  const allChecked =
    users.data !== undefined &&
    users.data.meta.total <= users.data.items.length;

  return (
    <div className="space-y-4">
      <p className="text-muted text-sm leading-6">
        {members
          ? `${members} miembro${members === 1 ? " tiene" : "s tienen"} el rol “${role.name}”. Asígnales otro antes de eliminarlo; si no, perderían el acceso.`
          : allChecked
            ? `Se eliminará el rol “${role.name}”. Nadie lo tiene asignado.`
            : `Se eliminará el rol “${role.name}”. No se pudo comprobar a todo el equipo: quien lo tenga asignado perderá el acceso.`}
      </p>
      <FormError error={remove.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {members || users.isLoading ? null : (
          <Button
            disabled={remove.isPending}
            variant="danger"
            onClick={() => remove.mutate(role.id, { onSuccess: onDone })}
          >
            {remove.isPending ? "Eliminando…" : "Eliminar"}
          </Button>
        )}
      </div>
    </div>
  );
}
