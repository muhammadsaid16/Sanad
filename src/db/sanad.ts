import Dexie, { type EntityTable } from "dexie";

export type ProviderType = "WE" | "Vodafone" | "Orange" | "e&";
export type IssueType =
  | "unstable"
  | "slow_speed"
  | "quota_drain"
  | "dead_line"
  | "custom";
export type TicketStatus = "open" | "closed_unresolved" | "resolved";
export type PhotoCategory = "router_leds" | "line_stats" | "quota" | "other";
export type TicketChannel = "call" | "chat" | "branch";

export interface LineProfile {
  id: string;
  label: string;
  provider: ProviderType;
  lineNumber: string;
  subscribedSpeedMbps: number;
  ownerName?: string;
  createdAt: number;
}

export interface DiagnosticLog {
  id: string;
  lineId: string;
  timestamp: number;
  downloadMbps: number;
  pingMs: number; // HTTP fetch response time, retained for backup compatibility.
  jitterMs: number;
  packetLossPercent: number; // Failed HTTP samples, not ICMP packet loss.
  isOfflineOutage: boolean;
  note?: string;
}

export interface EvidencePhoto {
  id: string;
  caption: string;
  category: PhotoCategory;
  watermarkedDataUrl: string;
  capturedAt: number;
}

export interface IncidentReport {
  id: string;
  lineId: string;
  issueType: IssueType;
  customTitle?: string;
  description: string;
  photos: EvidencePhoto[];
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  lineId: string;
  ticketNumber: string;
  channel: TicketChannel;
  agentResponse: string;
  status: TicketStatus;
  openedAt: number;
  updatedAt: number;
}

export interface SanadBackupPayload {
  format: "sanad-backup";
  version: 1;
  exportedAt: string;
  profiles: LineProfile[];
  diagnostics: DiagnosticLog[];
  incidents: IncidentReport[];
  tickets: SupportTicket[];
}

const PROVIDER_TYPES: readonly ProviderType[] = [
  "WE",
  "Vodafone",
  "Orange",
  "e&",
];
const ISSUE_TYPES: readonly IssueType[] = [
  "unstable",
  "slow_speed",
  "quota_drain",
  "dead_line",
  "custom",
];
const TICKET_STATUSES: readonly TicketStatus[] = [
  "open",
  "closed_unresolved",
  "resolved",
];
const PHOTO_CATEGORIES: readonly PhotoCategory[] = [
  "router_leds",
  "line_stats",
  "quota",
  "other",
];
const TICKET_CHANNELS: readonly TicketChannel[] = ["call", "chat", "branch"];
const MAX_BACKUP_PHOTO_LENGTH = 15 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function validateLineProfile(value: unknown): value is LineProfile {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.label) &&
    isOneOf(value.provider, PROVIDER_TYPES) &&
    isNonEmptyString(value.lineNumber) &&
    isFiniteNumber(value.subscribedSpeedMbps) &&
    value.subscribedSpeedMbps > 0 &&
    (value.ownerName === undefined || typeof value.ownerName === "string") &&
    isFiniteNumber(value.createdAt) &&
    value.createdAt >= 0
  );
}

function validateDiagnosticLog(value: unknown): value is DiagnosticLog {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.lineId) &&
    isFiniteNumber(value.timestamp) &&
    value.timestamp >= 0 &&
    isFiniteNumber(value.downloadMbps) &&
    value.downloadMbps >= 0 &&
    isFiniteNumber(value.pingMs) &&
    value.pingMs >= 0 &&
    isFiniteNumber(value.jitterMs) &&
    value.jitterMs >= 0 &&
    isFiniteNumber(value.packetLossPercent) &&
    value.packetLossPercent >= 0 &&
    value.packetLossPercent <= 100 &&
    typeof value.isOfflineOutage === "boolean" &&
    (value.note === undefined || typeof value.note === "string")
  );
}

function validateEvidencePhoto(value: unknown): value is EvidencePhoto {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.caption) &&
    isOneOf(value.category, PHOTO_CATEGORIES) &&
    isNonEmptyString(value.watermarkedDataUrl) &&
    value.watermarkedDataUrl.startsWith("data:image/jpeg;base64,") &&
    value.watermarkedDataUrl.length <= MAX_BACKUP_PHOTO_LENGTH &&
    isFiniteNumber(value.capturedAt) &&
    value.capturedAt >= 0
  );
}

function validateIncidentReport(value: unknown): value is IncidentReport {
  if (!isRecord(value)) return false;
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.lineId) ||
    !isOneOf(value.issueType, ISSUE_TYPES) ||
    typeof value.description !== "string" ||
    !isFiniteNumber(value.createdAt) ||
    value.createdAt < 0
  ) {
    return false;
  }
  if (value.customTitle !== undefined && typeof value.customTitle !== "string") {
    return false;
  }
  if (!Array.isArray(value.photos)) return false;
  return value.photos.every(validateEvidencePhoto);
}

function validateSupportTicket(value: unknown): value is SupportTicket {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.lineId) &&
    isNonEmptyString(value.ticketNumber) &&
    isOneOf(value.channel, TICKET_CHANNELS) &&
    typeof value.agentResponse === "string" &&
    isOneOf(value.status, TICKET_STATUSES) &&
    isFiniteNumber(value.openedAt) &&
    value.openedAt >= 0 &&
    isFiniteNumber(value.updatedAt) &&
    value.updatedAt >= 0
  );
}

function validateArray<T>(
  value: unknown,
  validator: (item: unknown) => item is T,
  label: string
): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`النسخة الاحتياطية لا تحتوي على قائمة ${label} صالحة.`);
  }
  const result: T[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const item = value[i];
    if (!validator(item)) {
      throw new Error(`عنصر غير صالح في ${label} عند الفهرس ${i}.`);
    }
    result.push(item);
  }
  return result;
}

function assertUniqueIds<T extends { id: string }>(items: T[], label: string): void {
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) {
      throw new Error(`معرّف مكرر في ${label}: ${item.id}.`);
    }
    ids.add(item.id);
  }
}

class SanadDatabase extends Dexie {
  profiles!: EntityTable<LineProfile, "id">;
  diagnostics!: EntityTable<DiagnosticLog, "id">;
  incidents!: EntityTable<IncidentReport, "id">;
  tickets!: EntityTable<SupportTicket, "id">;

  constructor() {
    super("SanadTelecomDB");
    this.version(1).stores({
      profiles: "id, provider, lineNumber",
      diagnostics: "id, lineId, timestamp, [lineId+timestamp]",
      incidents: "id, lineId, issueType, createdAt",
      tickets: "id, lineId, status, openedAt",
    });
  }
}

export const sanadDb = new SanadDatabase();

export async function deleteLineAndRecords(lineId: string): Promise<void> {
  if (!isNonEmptyString(lineId)) {
    throw new Error("معرّف الخط غير صالح.");
  }
  await sanadDb.transaction(
    "rw",
    sanadDb.profiles,
    sanadDb.diagnostics,
    sanadDb.incidents,
    sanadDb.tickets,
    async () => {
      await Promise.all([
        sanadDb.profiles.delete(lineId),
        sanadDb.diagnostics.where("lineId").equals(lineId).delete(),
        sanadDb.incidents.where("lineId").equals(lineId).delete(),
        sanadDb.tickets.where("lineId").equals(lineId).delete(),
      ]);
    }
  );
}

export async function exportSanadBackup(): Promise<SanadBackupPayload> {
  const [profiles, diagnostics, incidents, tickets] = await Promise.all([
    sanadDb.profiles.toArray(),
    sanadDb.diagnostics.toArray(),
    sanadDb.incidents.toArray(),
    sanadDb.tickets.toArray(),
  ]);
  return {
    format: "sanad-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles,
    diagnostics,
    incidents,
    tickets,
  };
}

export async function restoreSanadBackup(value: unknown): Promise<void> {
  if (!isRecord(value)) {
    throw new Error("الملف لا يحتوي على نسخة سند احتياطية صالحة.");
  }

  if (value.format !== "sanad-backup" || value.version !== 1) {
    throw new Error("صيغة النسخة الاحتياطية غير مدعومة أو الملف غير مكتمل.");
  }
  if (
    typeof value.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(value.exportedAt))
  ) {
    throw new Error("تاريخ إنشاء النسخة الاحتياطية غير صالح.");
  }

  const profiles = validateArray(value.profiles, validateLineProfile, "الخطوط");
  const diagnostics = validateArray(
    value.diagnostics,
    validateDiagnosticLog,
    "القياسات"
  );
  const incidents = validateArray(
    value.incidents,
    validateIncidentReport,
    "البلاغات"
  );
  const tickets = validateArray(
    value.tickets,
    validateSupportTicket,
    "الشكاوى"
  );

  assertUniqueIds(profiles, "الخطوط");
  assertUniqueIds(diagnostics, "القياسات");
  assertUniqueIds(incidents, "البلاغات");
  assertUniqueIds(tickets, "الشكاوى");

  const lineIds = new Set(profiles.map((profile) => profile.id));
  const hasMissingLine = [...diagnostics, ...incidents, ...tickets].some(
    (record) => !lineIds.has(record.lineId)
  );
  if (hasMissingLine) {
    throw new Error("تحتوي النسخة على سجلات مرتبطة بخط غير موجود.");
  }

  const photos = incidents.flatMap((incident) => incident.photos);
  assertUniqueIds(photos, "الصور");

  await sanadDb.transaction(
    "rw",
    sanadDb.profiles,
    sanadDb.diagnostics,
    sanadDb.incidents,
    sanadDb.tickets,
    async () => {
      await Promise.all([
        sanadDb.profiles.clear(),
        sanadDb.diagnostics.clear(),
        sanadDb.incidents.clear(),
        sanadDb.tickets.clear(),
      ]);
      await Promise.all([
        profiles.length ? sanadDb.profiles.bulkPut(profiles) : Promise.resolve(),
        diagnostics.length
          ? sanadDb.diagnostics.bulkPut(diagnostics)
          : Promise.resolve(),
        incidents.length
          ? sanadDb.incidents.bulkPut(incidents)
          : Promise.resolve(),
        tickets.length
          ? sanadDb.tickets.bulkPut(tickets)
          : Promise.resolve(),
      ]);
    }
  );
}
