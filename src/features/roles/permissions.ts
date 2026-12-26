import type { Role } from "@/types/domain";
import { titleCase } from "@/lib/utils";

const modules: Record<string, string> = {
  activities: "Actividad",
  analytics: "Analítica",
  approvals: "Aprobaciones",
  audiences: "Audiencias",
  audit: "Auditoría",
  automations: "Automatizaciones",
  calendar_connections: "Conexiones de calendario",
  campaigns: "Campañas",
  catalog: "Catálogo",
  consent: "Consentimiento",
  contacts: "Contactos",
  conversations: "Conversaciones",
  custom_entities: "Entidades personalizadas",
  custom_fields: "Campos personalizados",
  deals: "Oportunidades",
  duplicates: "Duplicados",
  email_accounts: "Cuentas de correo",
  email_templates: "Plantillas de correo",
  erp_sync: "Sincronización ERP",
  exports: "Exportaciones",
  files: "Archivos",
  forecast: "Pronóstico",
  form_submissions: "Respuestas de formularios",
  forms: "Formularios",
  goals: "Metas",
  imports: "Importaciones",
  inboxes: "Bandejas de entrada",
  integrations: "Integraciones",
  journeys: "Recorridos",
  knowledge: "Base de conocimiento",
  lead_routing: "Asignación de leads",
  lead_scoring: "Puntuación de leads",
  leads: "Leads",
  meetings: "Reuniones",
  notifications: "Notificaciones",
  organizations: "Organizaciones",
  pipelines: "Pipelines",
  playbooks: "Playbooks",
  pricing: "Precios",
  quotes: "Cotizaciones",
  relations: "Relaciones",
  reports: "Reportes",
  roles: "Roles",
  sales_structure: "Estructura comercial",
  saved_views: "Vistas guardadas",
  search: "Búsqueda",
  segments: "Segmentos",
  sequences: "Secuencias",
  settings: "Configuración",
  sla: "SLA",
  support: "Soporte",
  tags: "Etiquetas",
  tasks: "Tareas",
  territories: "Territorios",
  tickets: "Tickets",
  users: "Usuarios",
  webhooks: "Webhooks",
  whatsapp: "WhatsApp",
};

const actions: Record<string, string> = {
  accept: "Aceptar",
  approve: "Aprobar",
  assign: "Asignar",
  change_status: "Cambiar estado",
  comment_internal: "Comentar internamente",
  convert: "Convertir",
  create: "Crear",
  decide: "Decidir",
  delete: "Eliminar",
  enroll: "Inscribir",
  execute: "Ejecutar",
  manage: "Gestionar",
  publish: "Publicar",
  reply: "Responder",
  send: "Enviar",
  update: "Editar",
  view: "Ver",
};

export interface PermissionGroup {
  label: string;
  permissions: { key: string; label: string }[];
}

/**
 * The API has no endpoint listing its permissions. Its system role holds all
 * of them, so the catalogue is every key found in the existing roles.
 */
export function permissionGroups(roles: Role[]): PermissionGroup[] {
  const keys = new Set(
    roles.flatMap((role) => role.permissions?.map(({ key }) => key) ?? []),
  );
  const groups = new Map<string, PermissionGroup>();
  for (const key of [...keys].sort()) {
    const [module = key, action = ""] = key.split(".");
    const group = groups.get(module) ?? {
      label: modules[module] ?? titleCase(module),
      permissions: [],
    };
    group.permissions.push({
      key,
      label: actions[action] ?? titleCase(action),
    });
    groups.set(module, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "es"),
  );
}
