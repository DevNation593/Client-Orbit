"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useCreateRole, useUpdateRole } from "@/hooks/use-crm";
import { useAuthStore } from "@/lib/auth-store";
import type { Role } from "@/types/domain";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { permissionGroups, type PermissionGroup } from "../permissions";

export function RoleForm({
  role,
  roles,
  onDone,
}: {
  role?: Role;
  roles: Role[];
  onDone: () => void;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [selected, setSelected] = useState(
    () => new Set(role?.permissions?.map(({ key }) => key)),
  );
  const groups = useMemo(() => permissionGroups(roles), [roles]);
  const currentRoleId = useAuthStore((state) => state.user?.role?.id);
  const refreshSession = useAuthStore((state) => state.refresh);
  const create = useCreateRole();
  const update = useUpdateRole();
  const pending = create.isPending || update.isPending;
  const isOwnRole = role !== undefined && role.id === currentRoleId;

  const toggle = (keys: string[], checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const key of keys)
        if (checked) next.add(key);
        else next.delete(key);
      return next;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = { name, description, permission_keys: [...selected].sort() };
    if (role)
      update.mutate(
        { id: role.id, body },
        {
          onSuccess: () => {
            if (isOwnRole) void refreshSession();
            onDone();
          },
        },
      );
    else create.mutate(body, { onSuccess: onDone });
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="role-name">Nombre</Label>
          <Input
            id="role-name"
            maxLength={120}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="role-description">Descripción</Label>
          <Input
            id="role-description"
            maxLength={255}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold">Permisos ({selected.size})</p>
        <div className="border-border mt-2 max-h-[42vh] space-y-2 overflow-y-auto rounded-xl border p-2">
          {groups.map((group) => (
            <PermissionFieldset
              group={group}
              key={group.label}
              onToggle={toggle}
              selected={selected}
            />
          ))}
        </div>
      </div>
      {isOwnRole ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Este es tu propio rol: si quitas un permiso, tú también lo pierdes.
        </p>
      ) : null}
      <FormError error={create.error ?? update.error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {selected.size ? null : (
          <p className="text-muted mr-auto text-xs">
            Elige al menos un permiso.
          </p>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={pending || !selected.size} type="submit">
          {pending ? "Guardando…" : role ? "Guardar cambios" : "Crear rol"}
        </Button>
      </div>
    </form>
  );
}

function PermissionFieldset({
  group,
  selected,
  onToggle,
}: {
  group: PermissionGroup;
  selected: Set<string>;
  onToggle: (keys: string[], checked: boolean) => void;
}) {
  const allSelected = group.permissions.every(({ key }) => selected.has(key));
  return (
    <fieldset
      aria-label={group.label}
      className="bg-surface-subtle rounded-lg p-3"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold">{group.label}</span>
        <button
          aria-label={`${allSelected ? "Quitar" : "Marcar"} todo en ${group.label}`}
          className="text-brand text-xs font-bold"
          onClick={() =>
            onToggle(
              group.permissions.map(({ key }) => key),
              !allSelected,
            )
          }
          type="button"
        >
          {allSelected ? "Quitar todo" : "Marcar todo"}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        {group.permissions.map(({ key, label }) => (
          <label className="flex items-center gap-2 text-sm" key={key}>
            <input
              checked={selected.has(key)}
              className="text-brand h-4 w-4"
              onChange={(event) => onToggle([key], event.target.checked)}
              type="checkbox"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
