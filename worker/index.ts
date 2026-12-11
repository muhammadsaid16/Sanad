import { PAGE_LABELS, type AnalyticsData, type AnalyticsPeriod } from "../src/lib/analytics";

interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
}
export interface AnalyticsDatabase {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}
export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  ANALYTICS_DB?: AnalyticsDatabase;
  ANALYTICS_ADMIN_TOKEN?: string;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: {
  "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
} });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DAY = 86400;

async function authorized(request: Request, secret?: string) {
  if (!secret) return false;
  const supplied = request.headers.get("Authorization") || "";
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([supplied, `Bearer ${secret}`].map(value => crypto.subtle.digest("SHA-256", encoder.encode(value))));
  const first = new Uint8Array(a), second = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < first.length; i++) difference |= first[i] ^ second[i];
  return difference === 0;
}

async function recordEvent(request: Request, db: AnalyticsDatabase) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "forbidden_origin" }, 403);
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ error: "invalid_content_type" }, 415);
  if (Number(request.headers.get("Content-Length")) > 2048) return json({ error: "payload_too_large" }, 413);
  const text = await request.text();
  if (text.length > 2048) return json({ error: "payload_too_large" }, 413);
  let event: Record<string, unknown>;
  try { const parsed: unknown = JSON.parse(text); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "invalid_event" }, 400); event = parsed as Record<string, unknown>; }
  catch { return json({ error: "invalid_json" }, 400); }
  if (![event.visitorId, event.sessionId, event.eventId].every(value => typeof value === "string" && uuid.test(value)) ||
    typeof event.path !== "string" || !Object.hasOwn(PAGE_LABELS, event.path) ||
    !["pageview", "heartbeat"].includes(String(event.type)) ||
    !["mobile", "desktop", "tablet"].includes(String(event.device)) ||
    typeof event.source !== "string" || event.source.length > 100 || !/^[a-z0-9.-]+$/i.test(event.source)) return json({ error: "invalid_event" }, 400);
  const now = Math.floor(Date.now() / 1000);
  if (event.type === "heartbeat") {
    await db.batch([db.prepare("UPDATE sessions SET last_seen = ? WHERE id = ? AND visitor_id = ?").bind(now, event.sessionId, event.visitorId)]);
    return json({ ok: true });
  }
  const countryHeader = (request as Request & { cf?: { country?: string } }).cf?.country;
  const country = countryHeader && /^[A-Z]{2}$/.test(countryHeader) ? countryHeader : "XX";
  await db.batch([
    db.prepare(`INSERT INTO sessions (id, visitor_id, started_at, last_seen, device, source, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET last_seen = MAX(sessions.last_seen, excluded.last_seen)
      WHERE sessions.visitor_id = excluded.visitor_id`).bind(event.sessionId, event.visitorId, now, now, event.device, event.source, country),
    db.prepare(`INSERT OR IGNORE INTO pageviews (id, session_id, path, occurred_at)
      SELECT ?, id, ?, ? FROM sessions WHERE id = ? AND visitor_id = ?`).bind(event.eventId, event.path, now, event.sessionId, event.visitorId),
  ]);
  return json({ ok: true }, 202);
}

async function summary(db: AnalyticsDatabase, period: AnalyticsPeriod): Promise<AnalyticsData> {
  const now = new Date();
  const today = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000);
  const start = today - (period - 1) * DAY;
  const previousStart = start - period * DAY;
  const current = Math.floor(now.getTime() / 1000);
  const step = period === 1 ? 3600 : DAY;
  const sessionFilter = "EXISTS (SELECT 1 FROM pageviews p WHERE p.session_id = s.id AND p.occurred_at >= ? AND p.occurred_at <= ?)";
  const rows = <T>(sql: string, ...values: unknown[]) => db.prepare(sql).bind(...values).all<T>().then(result => result.results);
  const [totals, previous, active, trendRows, pages, devices, sources, countries] = await Promise.all([
    db.prepare(`SELECT COUNT(DISTINCT s.visitor_id) AS visitors, COUNT(DISTINCT s.id) AS sessions, COUNT(*) AS pageviews FROM pageviews p JOIN sessions s ON p.session_id = s.id WHERE p.occurred_at >= ? AND p.occurred_at <= ?`).bind(start, current).first<{ visitors: number; sessions: number; pageviews: number }>(),
    db.prepare("SELECT COUNT(DISTINCT s.visitor_id) AS count FROM pageviews p JOIN sessions s ON p.session_id = s.id WHERE p.occurred_at >= ? AND p.occurred_at < ?").bind(previousStart, start).first<{ count: number }>(),
    db.prepare("SELECT COUNT(DISTINCT visitor_id) AS count FROM sessions WHERE last_seen >= ? AND last_seen <= ?").bind(current - 300, current).first<{ count: number }>(),
    rows<{ bucket: number; visitors: number; pageviews: number }>(`SELECT CAST(p.occurred_at / ? AS INTEGER) * ? AS bucket, COUNT(DISTINCT s.visitor_id) AS visitors, COUNT(*) AS pageviews FROM pageviews p JOIN sessions s ON p.session_id = s.id WHERE p.occurred_at >= ? AND p.occurred_at <= ? GROUP BY bucket ORDER BY bucket`, step, step, start, current),
    rows<{ path: string; views: number; visitors: number }>("SELECT p.path, COUNT(*) AS views, COUNT(DISTINCT s.visitor_id) AS visitors FROM pageviews p JOIN sessions s ON p.session_id = s.id WHERE p.occurred_at >= ? AND p.occurred_at <= ? GROUP BY p.path ORDER BY views DESC", start, current),
    rows<{ name: string; count: number }>(`SELECT s.device AS name, COUNT(*) AS count FROM sessions s WHERE ${sessionFilter} GROUP BY s.device ORDER BY CASE s.device WHEN 'mobile' THEN 1 WHEN 'desktop' THEN 2 ELSE 3 END`, start, current),
    rows<{ name: string; count: number }>(`SELECT s.source AS name, COUNT(*) AS count FROM sessions s WHERE ${sessionFilter} GROUP BY s.source ORDER BY count DESC`, start, current),
    rows<{ name: string; count: number }>(`SELECT s.country AS name, COUNT(*) AS count FROM sessions s WHERE ${sessionFilter} GROUP BY s.country ORDER BY count DESC`, start, current),
  ]);
  const buckets = new Map(trendRows.map(row => [row.bucket, row]));
  const count = period === 1 ? now.getUTCHours() + 1 : period;
  const trend = Array.from({ length: count }, (_, i) => {
    const date = start + i * step;
    const row = buckets.get(date);
    return { date: new Date(date * 1000).toISOString(), visitors: row?.visitors || 0, pageviews: row?.pageviews || 0 };
  });
  function topThree(items: { name: string; count: number }[]) {
    const other = items.slice(3).reduce((sum, item) => sum + item.count, 0);
    return [...items.slice(0, 3), ...(other ? [{ name: "other", count: other }] : [])];
  }
  return { generatedAt: Date.now(), period, summary: { visitors: totals?.visitors || 0, sessions: totals?.sessions || 0, pageviews: totals?.pageviews || 0, previousVisitors: previous?.count || 0, active: active?.count || 0 }, trend, pages, devices, sources: topThree(sources), countries: topThree(countries) };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (url.pathname === "/api/analytics/summary") {
        if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
        if (!env.ANALYTICS_ADMIN_TOKEN) return json({ error: "analytics_not_configured" }, 503);
        if (!await authorized(request, env.ANALYTICS_ADMIN_TOKEN)) return json({ error: "unauthorized" }, 401);
        if (!env.ANALYTICS_DB) return json({ error: "analytics_not_configured" }, 503);
        const days = Number(url.searchParams.get("days") || "7");
        if (days !== 1 && days !== 7 && days !== 30) return json({ error: "invalid_period" }, 400);
        return json(await summary(env.ANALYTICS_DB, days));
      }
      if (url.pathname === "/api/analytics/event") {
        if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        if (!env.ANALYTICS_DB) return json({ error: "analytics_not_configured" }, 503);
        return await recordEvent(request, env.ANALYTICS_DB);
      }
      return json({ error: "not_found" }, 404);
    } catch { return json({ error: "analytics_unavailable" }, 503); }
  },
  async scheduled(_event: unknown, env: Env) {
    if (!env.ANALYTICS_DB) return;
    const cutoff = Math.floor(Date.now() / 1000) - 90 * DAY;
    await env.ANALYTICS_DB.batch([
      env.ANALYTICS_DB.prepare("DELETE FROM pageviews WHERE occurred_at < ?").bind(cutoff),
      env.ANALYTICS_DB.prepare("DELETE FROM sessions WHERE last_seen < ? AND NOT EXISTS (SELECT 1 FROM pageviews p WHERE p.session_id = sessions.id)").bind(cutoff),
    ]);
  },
};
