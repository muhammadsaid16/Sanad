import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { restoreSanadBackup, sanadDb, type SanadBackupPayload } from "../sanad";

const validBackup = (): SanadBackupPayload => ({
  format: "sanad-backup",
  version: 1,
  exportedAt: new Date("2026-01-01T00:00:00.000Z").toISOString(),
  profiles: [
    {
      id: "line-1",
      label: "نت البيت",
      provider: "WE",
      lineNumber: "02-23456789",
      subscribedSpeedMbps: 100,
      createdAt: 1_700_000_000_000,
    },
  ],
  diagnostics: [
    {
      id: "diagnostic-1",
      lineId: "line-1",
      timestamp: 1_700_000_000_001,
      downloadMbps: 25,
      pingMs: 45,
      jitterMs: 8,
      packetLossPercent: 10,
      isOfflineOutage: false,
    },
  ],
  incidents: [
    {
      id: "incident-1",
      lineId: "line-1",
      issueType: "unstable",
      description: "فصل متكرر",
      photos: [
        {
          id: "photo-1",
          caption: "لمبات الراوتر",
          category: "router_leds",
          watermarkedDataUrl: "data:image/jpeg;base64,AA==",
          capturedAt: 1_700_000_000_002,
        },
      ],
      createdAt: 1_700_000_000_002,
    },
  ],
  tickets: [
    {
      id: "ticket-1",
      lineId: "line-1",
      ticketNumber: "998877",
      channel: "call",
      agentResponse: "قيد المتابعة",
      status: "open",
      openedAt: 1_700_000_000_003,
      updatedAt: 1_700_000_000_003,
    },
  ],
});

beforeEach(async () => {
  await sanadDb.delete();
  await sanadDb.open();
});

afterEach(async () => {
  await sanadDb.delete();
});

describe("backup validation", () => {
  it("rejects invalid backup payloads cleanly", async () => {
    await expect(restoreSanadBackup(null)).rejects.toThrow();
    await expect(restoreSanadBackup({ format: "wrong", version: 1 })).rejects.toThrow();
    await expect(
      restoreSanadBackup({ format: "sanad-backup", version: 2, profiles: [] })
    ).rejects.toThrow();
  });

  it("restores profiles, evidence photos, diagnostics, and tickets", async () => {
    const backup = validBackup();

    await restoreSanadBackup(backup);

    expect(await sanadDb.profiles.toArray()).toEqual(backup.profiles);
    expect(await sanadDb.diagnostics.toArray()).toEqual(backup.diagnostics);
    expect(await sanadDb.incidents.toArray()).toEqual(backup.incidents);
    expect(await sanadDb.tickets.toArray()).toEqual(backup.tickets);
  });

  it("rejects records that reference a line missing from the backup", async () => {
    const backup = validBackup();
    backup.diagnostics[0].lineId = "missing-line";

    await expect(restoreSanadBackup(backup)).rejects.toThrow("خط غير موجود");
    expect(await sanadDb.profiles.count()).toBe(0);
  });

  it("rejects duplicate IDs before changing the current database", async () => {
    const backup = validBackup();
    const existingProfile = { ...backup.profiles[0], id: "already-saved-line" };
    await sanadDb.profiles.add(existingProfile);
    backup.tickets.push({ ...backup.tickets[0], ticketNumber: "998878" });

    await expect(restoreSanadBackup(backup)).rejects.toThrow("معرّف مكرر");
    expect(await sanadDb.profiles.toArray()).toEqual([existingProfile]);
  });
});
