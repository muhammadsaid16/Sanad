import type { IssueType, PhotoCategory, ProviderType, TicketChannel, TicketStatus } from "../db/sanad";

export const PROVIDERS: ProviderType[] = ["WE", "Vodafone", "Orange", "e&"];

export const PROVIDER_META: Record<
  ProviderType,
  { name: string; accent: string; supportPhone: string }
> = {
  WE: { name: "WE (المصرية للاتصالات)", accent: "#71d9b2", supportPhone: "111" },
  Vodafone: { name: "فودافون مصر", accent: "#f26472", supportPhone: "2828 / 888" },
  Orange: { name: "أورنج مصر", accent: "#ff9d45", supportPhone: "16333 / 110" },
  "e&": { name: "إي آند (اتصالات)", accent: "#a18aff", supportPhone: "16511 / 333" },
};

export const PACKAGE_SPEEDS = [30, 70, 100, 200] as const;

export const ISSUE_LABELS: Record<IssueType, string> = {
  unstable: "تقطيع متكرر",
  slow_speed: "بطء شديد في السرعة",
  quota_drain: "سحب غير منطقي للباقة",
  dead_line: "انقطاع كامل للخدمة",
  custom: "مشكلة مخصصة",
};

export const PHOTO_CATEGORY_LABELS: Record<PhotoCategory, string> = {
  router_leds: "لمبات الراوتر",
  line_stats: "إحصاءات الخط (192.168.1.1)",
  quota: "استهلاك الباقة",
  other: "صورة مرفقة",
};

export const CHANNEL_LABELS: Record<TicketChannel, string> = {
  call: "مكالمة هاتفية",
  chat: "محادثة إلكترونية",
  branch: "زيارة فرع",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "مفتوحة قيد المتابعة",
  closed_unresolved: "أُغلقت دون حل",
  resolved: "تم الحل",
};

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "medium",
  }).format(new Date(timestamp));
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
