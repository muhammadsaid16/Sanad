import type { DiagnosticLog } from "../db/sanad";
import { createId } from "./constants";

export async function runConnectionDiagnostic(lineId: string): Promise<DiagnosticLog> {
  const startedAt = Date.now();

  const pingSamples = await Promise.all(
    Array.from({ length: 10 }, async (_, index) => {
      const t0 = performance.now();
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      try {
        await fetch(`https://www.google.com/generate_204?sanad=${startedAt}-${index}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
        return performance.now() - t0;
      } catch {
        return null;
      } finally {
        window.clearTimeout(timer);
      }
    })
  );

  const valid = pingSamples.filter((value): value is number => value !== null);
  const pingMs = valid.length
    ? Math.round(valid.reduce((sum, value) => sum + value, 0) / valid.length)
    : 0;

  const deltas = valid.slice(1).map((value, idx) => Math.abs(value - valid[idx]));
  const jitterMs = deltas.length
    ? Math.round(deltas.reduce((sum, value) => sum + value, 0) / deltas.length)
    : 0;

  const packetLossPercent = Math.round(((10 - valid.length) / 10) * 100);

  let downloadMbps = 0;
  const dlController = new AbortController();
  const dlTimer = window.setTimeout(() => dlController.abort(), 9000);
  try {
    const dlStart = performance.now();
    const response = await fetch(
      `https://speed.cloudflare.com/__down?bytes=750000&sanad=${startedAt}`,
      { cache: "no-store", signal: dlController.signal }
    );
    const buffer = await response.arrayBuffer();
    const elapsedSec = Math.max((performance.now() - dlStart) / 1000, 0.001);
    downloadMbps = Number(((buffer.byteLength * 8) / elapsedSec / 1_000_000).toFixed(1));
  } catch {
    downloadMbps = 0;
  } finally {
    window.clearTimeout(dlTimer);
  }

  return {
    id: createId(),
    lineId,
    timestamp: startedAt,
    downloadMbps,
    pingMs,
    jitterMs,
    packetLossPercent,
    isOfflineOutage: downloadMbps === 0 && valid.length === 0,
  };
}
