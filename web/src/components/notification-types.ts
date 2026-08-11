export type NotificationType = "TASK_DUE" | "TASK_OVERDUE" | "VISIT_UPCOMING" | "SYSTEM";

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  targetUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  scheduledFor: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  data: NotificationItem[];
  page: { nextCursor: string | null; hasMore: boolean };
};

export function notificationIcon(type: NotificationType) {
  if (type === "TASK_OVERDUE") return "!";
  if (type === "TASK_DUE") return "✓";
  if (type === "VISIT_UPCOMING") return "◇";
  return "i";
}

export function notificationClass(type: NotificationType) {
  return type.toLowerCase();
}

export function notificationDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function notificationMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}
