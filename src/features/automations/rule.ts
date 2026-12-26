import type { JsonValue } from "@/types/api";
import type { Automation } from "@/types/domain";

type JsonObject = Record<string, JsonValue>;

export interface RuleForm {
  eventType: string;
  conditionField: string;
  conditionOperator: string;
  conditionValue: string;
  actionType: string;
  taskTitle: string;
  userId: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  endpointId: string;
}

export const emptyRule: RuleForm = {
  eventType: "contact.created",
  conditionField: "",
  conditionOperator: "eq",
  conditionValue: "",
  actionType: "create_task",
  taskTitle: "Dar seguimiento",
  userId: "",
  emailTo: "field:email",
  emailSubject: "",
  emailBody: "",
  endpointId: "",
};

function objects(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? (value as JsonObject[]) : [];
}

function text(value: JsonValue | undefined) {
  if (value === undefined || value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function ruleFrom(automation: Automation): RuleForm {
  const condition = objects(automation.config.conditions)[0];
  const action = objects(automation.config.actions)[0];
  return {
    eventType: automation.event_type,
    conditionField: text(condition?.field),
    conditionOperator: text(condition?.operator) || "eq",
    conditionValue: text(condition?.value),
    actionType: text(action?.type) || emptyRule.actionType,
    taskTitle: text(action?.title) || emptyRule.taskTitle,
    userId: text(action?.user_id),
    emailTo: text(action?.to) || emptyRule.emailTo,
    emailSubject: text(action?.subject),
    emailBody: text(action?.body),
    endpointId: text(action?.endpoint_id),
  };
}

/** Conditions and actions after the first, which the form cannot show. */
export function hiddenParts(automation: Automation) {
  return (
    Math.max(0, objects(automation.config.conditions).length - 1) +
    Math.max(0, objects(automation.config.actions).length - 1)
  );
}

function actionValues(rule: RuleForm): JsonObject {
  switch (rule.actionType) {
    case "create_task":
      return { title: rule.taskTitle };
    case "assign_user":
      return { user_id: Number(rule.userId) };
    case "send_email":
      return {
        to: rule.emailTo,
        subject: rule.emailSubject,
        body: rule.emailBody,
      };
    case "webhook":
      return { endpoint_id: Number(rule.endpointId) };
    default:
      return {};
  }
}

/** Applies the form over the stored config, keeping whatever it cannot show. */
export function configFrom(rule: RuleForm, stored: JsonObject = {}) {
  const [condition, ...otherConditions] = objects(stored.conditions);
  const [action, ...otherActions] = objects(stored.actions);
  // Only an edited value becomes text; numbers and booleans keep their type.
  const value =
    condition && text(condition.value) === rule.conditionValue
      ? (condition.value ?? null)
      : rule.conditionValue;
  return {
    ...stored,
    trigger: {
      ...(stored.trigger as JsonObject | undefined),
      type: rule.eventType,
    },
    conditions: [
      ...(rule.conditionField
        ? [
            {
              ...condition,
              field: rule.conditionField,
              operator: rule.conditionOperator,
              value,
            },
          ]
        : []),
      ...otherConditions,
    ],
    actions: [
      {
        ...(action?.type === rule.actionType ? action : {}),
        type: rule.actionType,
        ...actionValues(rule),
      },
      ...otherActions,
    ],
  };
}
