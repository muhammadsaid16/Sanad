// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { runConnectionDiagnostic } from "../diagnostics";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("connection diagnostics", () => {
  it("summarizes successful and failed HTTP samples and records the download estimate", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("generate_204")) {
        const index = Number(new URL(url).searchParams.get("sanad")?.split("-").at(-1));
        return index === 2 || index === 5
          ? Promise.reject(new Error("sample failed"))
          : Promise.resolve({} as Response);
      }
      return Promise.resolve({
        ok: true,
        body: null,
        arrayBuffer: async () => new ArrayBuffer(64 * 1024),
      } as Response);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await runConnectionDiagnostic("line-1");

    expect(result.lineId).toBe("line-1");
    expect(result.packetLossPercent).toBe(20);
    expect(result.pingMs).toBeGreaterThanOrEqual(0);
    expect(result.jitterMs).toBeGreaterThanOrEqual(0);
    expect(result.downloadMbps).toBeGreaterThan(0);
    expect(result.isOfflineOutage).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(11);
  });

  it("marks the result as an outage when every request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));

    const result = await runConnectionDiagnostic("line-offline");

    expect(result.downloadMbps).toBe(0);
    expect(result.packetLossPercent).toBe(100);
    expect(result.isOfflineOutage).toBe(true);
  });
});
