import type { DiagnosticLog } from "../db/sanad";
import { createId } from "./constants";

const PING_SAMPLES = 10;
const PING_TIMEOUT_MS = 1200;
const DOWNLOAD_TIMEOUT_MS = 9000;
const DOWNLOAD_BYTES = 2 * 1024 * 1024;
const SAMPLE_GAP_MS = 80;
const PING_URL = "https://www.google.com/generate_204";
const DOWNLOAD_URL = "https://speed.cloudflare.com/__down";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

async function measurePingOnce(
  startedAt: number,
  index: number
): Promise<number | null> {
  const t0 = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), PING_TIMEOUT_MS);

  try {
    await fetch(`${PING_URL}?sanad=${startedAt}-${index}`, {
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    });
    const elapsed = performance.now() - t0;
    return isFiniteNumber(elapsed) && elapsed >= 0 ? elapsed : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function measureDownloadMbps(startedAt: number): Promise<number> {
  const dlController = new AbortController();
  const dlStart = performance.now();
  let receivedBytes = 0;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const dlTimer = window.setTimeout(
    () => dlController.abort(),
    DOWNLOAD_TIMEOUT_MS
  );

  try {
    const response = await fetch(
      `${DOWNLOAD_URL}?bytes=${DOWNLOAD_BYTES}&sanad=${startedAt}`,
      { cache: "no-store", signal: dlController.signal }
    );

    if (!response.ok) return 0;

    if (response.body) {
      reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        receivedBytes += value?.byteLength ?? 0;
      }
    } else {
      receivedBytes = (await response.arrayBuffer()).byteLength;
    }
  } catch {
    // Keep partial bytes received before a slow request timed out.
  } finally {
    window.clearTimeout(dlTimer);
    reader?.releaseLock();
  }

  if (receivedBytes <= 0) return 0;

  const elapsedSec = Math.max((performance.now() - dlStart) / 1000, 0.001);
  if (!isFiniteNumber(elapsedSec) || elapsedSec <= 0) return 0;

  const mbps = (receivedBytes * 8) / elapsedSec / 1_000_000;
  if (!isFiniteNumber(mbps) || mbps < 0) return 0;

  return Number(mbps.toFixed(1));
}

export async function runConnectionDiagnostic(
  lineId: string
): Promise<DiagnosticLog> {
  const startedAt = Date.now();

  const pingSamples: Array<number | null> = [];
  for (let index = 0; index < PING_SAMPLES; index += 1) {
    pingSamples.push(await measurePingOnce(startedAt, index));
    if (index < PING_SAMPLES - 1) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, SAMPLE_GAP_MS));
    }
  }

  const valid = pingSamples.filter(
    (value): value is number => isFiniteNumber(value) && value >= 0
  );

  const pingMs = valid.length
    ? Math.round(
        valid.reduce((sum, value) => sum + value, 0) / valid.length
      )
    : 0;

  const deltas = valid
    .slice(1)
    .map((value, idx) => Math.abs(value - valid[idx]));

  const jitterMs = deltas.length
    ? Math.round(deltas.reduce((sum, value) => sum + value, 0) / deltas.length)
    : 0;

  const packetLossPercent = Math.round(
    ((PING_SAMPLES - valid.length) / PING_SAMPLES) * 100
  );

  const downloadMbps = await measureDownloadMbps(startedAt);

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
