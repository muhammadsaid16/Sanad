import { describe, expect, it } from "vitest";
import {
  buildComplaintText,
  computeAverageSpeed,
  elapsedLabel,
  isTicketEscalatable,
} from "../complaint";
import type { DiagnosticLog, IncidentReport, LineProfile, SupportTicket } from "../../db/sanad";

const profile: LineProfile = {
  id: "line-1",
  label: "نت البيت",
  provider: "WE",
  lineNumber: "02-23456789",
  subscribedSpeedMbps: 100,
  ownerName: "محمد سعيد",
  createdAt: 1_700_000_000_000,
};

describe("complaint helpers", () => {
  it("detects 48h and closed_unresolved escalation correctly", () => {
    const now = 1_700_200_000_000;
    const recentOpen: SupportTicket = {
      id: "t1",
      lineId: profile.id,
      ticketNumber: "1001",
      channel: "call",
      agentResponse: "",
      status: "open",
      openedAt: now - 10 * 3_600_000,
      updatedAt: now,
    };
    const oldOpen: SupportTicket = {
      ...recentOpen,
      id: "t2",
      ticketNumber: "1002",
      openedAt: now - 49 * 3_600_000,
    };
    const closedUnresolved: SupportTicket = {
      ...recentOpen,
      id: "t3",
      ticketNumber: "1003",
      status: "closed_unresolved",
    };
    const resolved: SupportTicket = {
      ...oldOpen,
      id: "t4",
      ticketNumber: "1004",
      status: "resolved",
    };

    expect(isTicketEscalatable(recentOpen, now)).toBe(false);
    expect(isTicketEscalatable(oldOpen, now)).toBe(true);
    expect(isTicketEscalatable(closedUnresolved, now)).toBe(true);
    expect(isTicketEscalatable(resolved, now)).toBe(false);
    expect(elapsedLabel(oldOpen.openedAt, now)).toContain("2 يوم");
  });

  it("builds Arabic NTRA complaint text with speed deficit and tickets", () => {
    const now = 1_700_200_000_000;
    const diagnostics: DiagnosticLog[] = [
      {
        id: "d1",
        lineId: profile.id,
        timestamp: now - 3600_000,
        downloadMbps: 12,
        pingMs: 45,
        jitterMs: 8,
        packetLossPercent: 10,
        isOfflineOutage: false,
      },
      {
        id: "d2",
        lineId: profile.id,
        timestamp: now - 1800_000,
        downloadMbps: 0,
        pingMs: 0,
        jitterMs: 0,
        packetLossPercent: 100,
        isOfflineOutage: true,
      },
    ];
    const incidents: IncidentReport[] = [
      {
        id: "i1",
        lineId: profile.id,
        issueType: "unstable",
        description: "فصل متكرر",
        photos: [],
        createdAt: now - 1800_000,
      },
    ];
    const tickets: SupportTicket[] = [
      {
        id: "t1",
        lineId: profile.id,
        ticketNumber: "998877",
        channel: "call",
        agentResponse: "قيد المتابعة",
        status: "open",
        openedAt: now - 50 * 3_600_000,
        updatedAt: now,
      },
    ];

    expect(computeAverageSpeed(diagnostics)).toBe(12);
    const text = buildComplaintText({ profile, diagnostics, incidents, tickets, now });
    expect(text).toContain("WE");
    expect(text).toContain("02-23456789");
    expect(text).toContain("12.0 ميجابت/ث");
    expect(text).toContain("12٪");
    expect(text).toContain("998877");
  });
});
