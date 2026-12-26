"use client";

import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { useCreateExport } from "@/hooks/use-crm";
import { FormError } from "@/components/common/form-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import type { RecentBatch } from "../use-recent-batches";

const entities: Record<string, string> = {
  contacts: "Contactos",
  organizations: "Organizaciones",
  leads: "Leads",
  deals: "Oportunidades",
  tasks: "Tareas",
};

export function ExportCard({
  onCreated,
}: {
  onCreated: (batch: RecentBatch) => void;
}) {
  const [entity, setEntity] = useState("contacts");
  const create = useCreateExport();
  const submit = async () => {
    // The callbacks of mutate() are dropped if the page is left meanwhile.
    try {
      const batch = await create.mutateAsync({ entity_type: entity });
      onCreated({ kind: "exports", id: batch.id, title: entities[entity]! });
    } catch {
      // Shown below through create.error.
    }
  };
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ArrowDownToLine size={19} />
          </span>
          <CardTitle>Exportar datos</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Select
          aria-label="Entidad a exportar"
          disabled={create.isPending}
          value={entity}
          onChange={(event) => setEntity(event.target.value)}
        >
          {Object.entries(entities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <p className="bg-surface-subtle text-muted rounded-xl p-4 text-sm leading-6">
          Se genera un CSV con todos los registros y sus datos principales, sin
          campos personalizados. Podrás descargarlo desde esta página cuando
          esté listo.
        </p>
        <FormError error={create.error} />
        <Button
          className="w-full"
          disabled={create.isPending}
          variant="secondary"
          onClick={() => void submit()}
        >
          {create.isPending ? "Solicitando…" : "Solicitar exportación"}
        </Button>
      </CardContent>
    </Card>
  );
}
