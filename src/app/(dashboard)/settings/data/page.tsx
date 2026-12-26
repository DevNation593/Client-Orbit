"use client";

import { useAuthStore } from "@/lib/auth-store";
import { Can } from "@/components/common/can";
import { PageHeader } from "@/components/common/page-header";
import { ExportCard } from "@/features/data/components/export-card";
import { ImportCard } from "@/features/data/components/import-card";
import { RecentBatches } from "@/features/data/components/recent-batches";
import { useRecentBatches } from "@/features/data/use-recent-batches";

export default function DataOperationsPage() {
  const userId = useAuthStore((state) => state.user?.id);
  const tenantId = useAuthStore((state) => state.tenant?.id);
  const scope = `${tenantId}:${userId}`;
  return (
    <>
      <PageHeader
        eyebrow="Operaciones"
        title="Importar y exportar"
        description="Trae registros desde una hoja de cálculo o descárgalos. El proceso continúa aunque salgas de esta página."
      />
      {tenantId && userId ? <DataOperations key={scope} scope={scope} /> : null}
    </>
  );
}

function DataOperations({ scope }: { scope: string }) {
  const { batches, add, remove } = useRecentBatches(scope);
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Can permission="imports.create">
          <ImportCard onCreated={add} />
        </Can>
        <Can permission="exports.create">
          <ExportCard onCreated={add} />
        </Can>
      </div>
      <RecentBatches batches={batches} onRemove={remove} />
    </>
  );
}
