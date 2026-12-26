"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  ContactRound,
  Plus,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { useMemo } from "react";
import {
  useAllDeals,
  useContacts,
  useLeads,
  usePipelines,
  useTasks,
} from "@/hooks/use-crm";
import { StageChart } from "@/features/deals/components/stage-chart";
import { dealOutcome, formatTotals } from "@/features/deals/metrics";
import type { Task } from "@/types/domain";
import { formatCurrency, formatRelativeDate } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { Avatar } from "@/components/common/avatar";
import { ErrorState } from "@/components/common/async-state";
import { Can } from "@/components/common/can";
import { StatusBadge } from "@/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const contacts = useContacts({
    page: 1,
    per_page: 8,
    sort: "created_at",
    direction: "desc",
  });
  const leads = useLeads({ page: 1, per_page: 1 });
  const convertedLeads = useLeads(withStatus("converted", 1));
  const lostLeads = useLeads(withStatus("lost", 1));
  const deals = useAllDeals();
  const pipelines = usePipelines();
  const pendingTasks = useTasks({
    ...withStatus("pending", 5),
    ...byDueDate,
  });
  const startedTasks = useTasks({
    ...withStatus("in_progress", 5),
    ...byDueDate,
  });

  const activeLeads =
    leads.data && convertedLeads.data && lostLeads.data
      ? leads.data.meta.total -
        convertedLeads.data.meta.total -
        lostLeads.data.meta.total
      : undefined;
  const openDeals = useMemo(
    () => deals.data?.items.filter((deal) => dealOutcome(deal) === "open"),
    [deals.data?.items],
  );
  const topDeals = [...(openDeals ?? [])]
    .sort((a, b) => Number(b.value) - Number(a.value))
    .slice(0, 4);
  const pipeline =
    pipelines.data?.find((entry) => entry.is_default) ?? pipelines.data?.[0];
  const openTaskCount =
    pendingTasks.data && startedTasks.data
      ? pendingTasks.data.meta.total + startedTasks.data.meta.total
      : undefined;
  const nextTasks = [
    ...(pendingTasks.data?.items ?? []),
    ...(startedTasks.data?.items ?? []),
  ]
    .sort((a, b) => compareDue(a, b))
    .slice(0, 5);

  if (contacts.isError && leads.isError && deals.isError && pendingTasks.isError)
    return (
      <ErrorState
        onRetry={() => {
          void contacts.refetch();
          void leads.refetch();
          void deals.refetch();
          void pendingTasks.refetch();
          void startedTasks.refetch();
          void convertedLeads.refetch();
          void lostLeads.refetch();
        }}
      />
    );
  return (
    <>
      <PageHeader
        eyebrow="Resumen ejecutivo"
        title="Buenos días, aquí está tu panorama"
        description="Una vista rápida del rendimiento y las prioridades de tu organización."
        action={
          <Can permission="contacts.create">
            <Link
              className="bg-brand hover:bg-brand-strong inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm"
              href="/contacts/new"
            >
              <Plus size={16} />
              Crear contacto
            </Link>
          </Can>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Contactos"
          value={contacts.data?.meta.total}
          detail="en tu base activa"
          icon={<ContactRound size={20} />}
          tone="purple"
        />
        <KpiCard
          label="Leads activos"
          value={activeLeads}
          detail="por trabajar"
          icon={<UsersRound size={20} />}
          tone="blue"
        />
        <KpiCard
          label="Valor en pipeline"
          value={openDeals && formatTotals(openDeals)}
          detail={
            deals.data?.complete === false
              ? `${deals.data.items.length} oportunidades más recientes`
              : "en oportunidades abiertas"
          }
          icon={<BriefcaseBusiness size={20} />}
          tone="orange"
        />
        <KpiCard
          label="Tareas abiertas"
          value={openTaskCount}
          detail="requieren seguimiento"
          icon={<CheckCircle2 size={20} />}
          tone="green"
        />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Oportunidades abiertas por etapa</CardTitle>
              <p className="text-muted mt-1 text-xs">
                {pipeline?.name ?? "Pipeline predeterminado"}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            {deals.isError || pipelines.isError ? (
              <p className="text-muted py-8 text-center text-sm">
                No se pudieron cargar las oportunidades.
              </p>
            ) : deals.isLoading || pipelines.isLoading ? (
              <p className="text-muted py-8 text-center text-sm">Cargando…</p>
            ) : (
              <StageChart deals={openDeals ?? []} pipeline={pipeline} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Prioridades</CardTitle>
              <p className="text-muted mt-1 text-xs">
                Tareas que necesitan atención
              </p>
            </div>
            <Link className="text-brand text-xs font-bold" href="/tasks">
              Ver todas
            </Link>
          </CardHeader>
          <CardContent className="space-y-1">
            {nextTasks.length ? (
              nextTasks.map((task) => (
                <Link
                  className="hover:bg-surface-subtle flex items-center gap-3 rounded-xl p-2.5 transition-colors"
                  href="/tasks"
                  key={task.id}
                >
                  <span className="text-warning flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50">
                    <CheckCircle2 size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {task.title}
                    </span>
                    <span className="text-muted mt-0.5 block text-xs">
                      {formatRelativeDate(task.due_at)}
                    </span>
                  </span>
                  <StatusBadge value={task.priority} />
                </Link>
              ))
            ) : (
              <div className="text-muted py-8 text-center text-sm">
                No tienes tareas pendientes.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Contactos recientes</CardTitle>
              <p className="text-muted mt-1 text-xs">
                Últimos registros agregados
              </p>
            </div>
            <Link
              className="text-brand inline-flex items-center gap-1 text-xs font-bold"
              href="/contacts"
            >
              Ver todos <ArrowUpRight size={14} />
            </Link>
          </CardHeader>
          <CardContent className="space-y-1">
            {contacts.data?.items.length ? (
              contacts.data.items.slice(0, 5).map((contact) => (
                <Link
                  className="hover:bg-surface-subtle flex items-center gap-3 rounded-xl p-2.5"
                  href={`/contacts/${contact.id}`}
                  key={contact.id}
                >
                  <Avatar
                    name={`${contact.first_name} ${contact.last_name ?? ""}`}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {contact.first_name} {contact.last_name}
                    </span>
                    <span className="text-muted block truncate text-xs">
                      {contact.email ?? "Sin correo"}
                    </span>
                  </span>
                  <span className="text-muted text-xs">
                    {formatRelativeDate(contact.created_at)}
                  </span>
                </Link>
              ))
            ) : (
              <div className="text-muted py-8 text-center text-sm">
                Todavía no hay contactos.
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Oportunidades</CardTitle>
              <p className="text-muted mt-1 text-xs">Negocios de mayor valor</p>
            </div>
            <Link className="text-brand text-xs font-bold" href="/deals">
              Pipeline
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {topDeals.length ? (
              topDeals.map((deal) => (
                <div className="flex items-center gap-3" key={deal.id}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                    <TrendingUp size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {deal.name}
                    </p>
                    <p className="text-muted mt-0.5 text-xs">
                      {deal.stage?.name ?? "Sin etapa"}
                    </p>
                  </div>
                  <span className="text-sm font-bold">
                    {formatCurrency(deal.value, deal.currency)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-muted py-8 text-center text-sm">
                Aún no hay oportunidades.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

const byDueDate = { sort: "due_at", direction: "asc" };

function withStatus(status: string, perPage: number) {
  return {
    page: 1,
    per_page: perPage,
    "filter[status][operator]": "eq",
    "filter[status][value]": status,
  };
}

/** Earliest first; tasks without a due date go last. */
function compareDue(a: Task, b: Task) {
  if (!a.due_at || !b.due_at) return Number(!a.due_at) - Number(!b.due_at);
  return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
}

function KpiCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value?: string | number;
  detail: string;
  icon: React.ReactNode;
  tone: "purple" | "blue" | "orange" | "green";
}) {
  const tones = {
    purple: "bg-brand-soft text-brand",
    blue: "bg-blue-50 text-blue-600",
    orange: "bg-orange-50 text-orange-600",
    green: "bg-emerald-50 text-success",
  };
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}
          >
            {icon}
          </span>
        </div>
        <p className="text-muted mt-5 text-sm font-semibold">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight">
          {value ?? "—"}
        </p>
        <p className="text-muted mt-1 text-xs">{detail}</p>
      </CardContent>
    </Card>
  );
}
