import Dexie, { type EntityTable } from "dexie";

export type ProviderType = "WE" | "Vodafone" | "Orange" | "e&";
export type IssueType = "unstable" | "slow_speed" | "quota_drain" | "dead_line" | "custom";
export type TicketStatus = "open" | "closed_unresolved" | "resolved";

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
  pingMs: number;
  jitterMs: number;
  packetLossPercent: number;
  isOfflineOutage: boolean;
  note?: string;
}

export interface EvidencePhoto {
  id: string;
  caption: string;
  category: "router_leds" | "line_stats" | "quota" | "other";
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
  channel: "call" | "chat" | "branch";
  agentResponse: string;
  status: TicketStatus;
  openedAt: number;
  updatedAt: number;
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

export async function exportSanadBackup() {
  const [profiles, diagnostics, incidents, tickets] = await Promise.all([
    sanadDb.profiles.toArray(), sanadDb.diagnostics.toArray(), sanadDb.incidents.toArray(), sanadDb.tickets.toArray(),
  ]);
  return { format: "sanad-backup", version: 1, exportedAt: new Date().toISOString(), profiles, diagnostics, incidents, tickets };
}

export async function restoreSanadBackup(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("الملف لا يحتوي على نسخة سند احتياطية.");
  const data = value as Record<string, unknown>;
  if (data.format !== "sanad-backup" || data.version !== 1 || !["profiles", "diagnostics", "incidents", "tickets"].every((key) => Array.isArray(data[key]))) {
    throw new Error("صيغة النسخة الاحتياطية غير مدعومة أو الملف غير مكتمل.");
  }
  await sanadDb.transaction("rw", sanadDb.profiles, sanadDb.diagnostics, sanadDb.incidents, sanadDb.tickets, async () => {
    await Promise.all([sanadDb.profiles.clear(), sanadDb.diagnostics.clear(), sanadDb.incidents.clear(), sanadDb.tickets.clear()]);
    await Promise.all([
      sanadDb.profiles.bulkPut(data.profiles as LineProfile[]),
      sanadDb.diagnostics.bulkPut(data.diagnostics as DiagnosticLog[]),
      sanadDb.incidents.bulkPut(data.incidents as IncidentReport[]),
      sanadDb.tickets.bulkPut(data.tickets as SupportTicket[]),
    ]);
  });
}
