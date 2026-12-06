import type {
  IssueType,
  PhotoCategory,
  ProviderType,
  TicketChannel,
  TicketStatus,
} from "../db/sanad";

export const PROVIDERS: readonly ProviderType[] = [
  "WE",
  "Vodafone",
  "Orange",
  "e&",
] as const;

export const PROVIDER_META: Readonly<
  Record<
    ProviderType,
    { name: string; accent: string; supportPhone: string }
  >
> = {
  WE: { name: "WE (المصرية للاتصالات)", accent: "#71d9b2", supportPhone: "111" },
  Vodafone: { name: "فودافون مصر", accent: "#f26472", supportPhone: "2828 / 888" },
  Orange: { name: "أورنج مصر", accent: "#ff9d45", supportPhone: "16333 / 110" },
  "e&": { name: "إي آند (اتصالات)", accent: "#a18aff", supportPhone: "16511 / 333" },
} as const;

export const PACKAGE_SPEEDS = [30, 70, 100, 200] as const;

export const ISSUE_LABELS: Readonly<Record<IssueType, string>> = {
  unstable: "تقطيع متكرر",
  slow_speed: "بطء شديد في السرعة",
  quota_drain: "سحب غير منطقي للباقة",
  dead_line: "انقطاع كامل للخدمة",
  custom: "مشكلة مخصصة",
} as const;

export const PHOTO_CATEGORY_LABELS: Readonly<Record<PhotoCategory, string>> = {
  router_leds: "لمبات الراوتر",
  line_stats: "إحصاءات الخط (192.168.1.1)",
  quota: "استهلاك الباقة",
  other: "صورة مرفقة",
} as const;

export const CHANNEL_LABELS: Readonly<Record<TicketChannel, string>> = {
  call: "مكالمة هاتفية",
  chat: "محادثة إلكترونية",
  branch: "زيارة فرع",
} as const;

export const TICKET_STATUS_LABELS: Readonly<Record<TicketStatus, string>> = {
  open: "مفتوحة قيد المتابعة",
  closed_unresolved: "أُغلقت دون حل",
  resolved: "تم الحل",
} as const;

const DATE_FORMATTER = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "medium",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "medium",
  timeStyle: "short",
});

function isValidTimestamp(timestamp: number): boolean {
  return Number.isFinite(timestamp) && !Number.isNaN(new Date(timestamp).getTime());
}

export function formatDateTime(timestamp: number): string {
  if (!isValidTimestamp(timestamp)) return "—";
  return DATE_TIME_FORMATTER.format(new Date(timestamp));
}

export function formatShortDate(timestamp: number): string {
  if (!isValidTimestamp(timestamp)) return "—";
  return DATE_FORMATTER.format(new Date(timestamp));
}

export function createId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}