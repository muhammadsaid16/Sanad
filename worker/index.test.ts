import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker, { type AnalyticsDatabase, type Env } from "./index";
import type { AnalyticsData } from "../src/lib/analytics";

const SECRET = "test-admin-key-that-is-at-least-32-characters";
const visitor = "2a08de50-bf81-416f-8e16-35a02f5c2671";
const session = "19e9209b-1f08-4ffc-97f0-147451a69eb2";
let sqlite: DatabaseSync;
let env: Env;

function statement(sql: string, values: unknown[] = []) {
  return {
    bind: (...next: unknown[]) => statement(sql, next),
    first: async <T>() => sqlite.prepare(sql).get(...values as (string | number)[]) as T | null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values as (string | number)[]) as T[] }),
    run: () => sqlite.prepare(sql).run(...values as (string | number)[]),
  };
}
function event(overrides: Record<string, unknown> = {}, origin = "https://sanad.test") {
  return new Request("https://sanad.test/api/analytics/event", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ type: "pageview", eventId: crypto.randomUUID(), visitorId: visitor, sessionId: session, path: "/", source: "direct", device: "mobile", ...overrides }) });
}
async function getSummary(days = "7", secret = SECRET) {
  const response = await login(secret);
  const cookie = response.headers.get("Set-Cookie")?.split(";")[0] || "";
  return privateRequest(`/api/analytics/summary?days=${days}`, cookie);
}

function login(password = SECRET, origin = "https://sanad.test", ip = "192.0.2.1") {
  return worker.fetch(new Request("https://sanad.test/analytics/login", { method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded", "CF-Connecting-IP": ip },
    body: new URLSearchParams({ password }),
  }), env);
}

function privateRequest(path: string, cookie: string) {
  return worker.fetch(new Request(`https://sanad.test${path}`, { headers: { Cookie: cookie } }), env);
}

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  sqlite.exec(readFileSync(new URL("../migrations/0001_analytics.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("../migrations/0002_admin_access.sql", import.meta.url), "utf8"));
  const db: AnalyticsDatabase = { prepare: statement, batch: async statements => {
    sqlite.exec("BEGIN");
    try { for (const item of statements) (item as ReturnType<typeof statement>).run(); sqlite.exec("COMMIT"); }
    catch (error) { sqlite.exec("ROLLBACK"); throw error; }
  } };
  env = { ANALYTICS_DB: db, ANALYTICS_ADMIN_TOKEN: SECRET, ASSETS: { fetch: async () => new Response("app shell") } };
});
afterEach(() => { sqlite.close(); vi.useRealTimers(); });

describe("central visitor analytics", () => {
  it("accepts the configured password including hash characters and rejects a different password", async () => {
    const password = "sample123###";
    env.ANALYTICS_ADMIN_TOKEN = password;
    expect((await getSummary("7", password)).status).toBe(200);
    expect((await getSummary("7", "sample123")).status).toBe(401);
    expect((await getSummary("7", "wrong-password")).status).toBe(401);
    env.ANALYTICS_ADMIN_TOKEN = "";
    expect((await getSummary("7", "")).status).toBe(503);
  });

  it("counts unique visitors across sessions and deduplicates retried events", async () => {
    const eventId = crypto.randomUUID();
    expect((await worker.fetch(event({ eventId }), env)).status).toBe(202);
    await worker.fetch(event({ eventId }), env);
    await worker.fetch(event({ path: "/evidence" }), env);
    await worker.fetch(event({ sessionId: crypto.randomUUID() }), env);
    await worker.fetch(event({ visitorId: crypto.randomUUID(), sessionId: crypto.randomUUID(), device: "desktop" }), env);
    const response = await getSummary();
    const data = await response.json() as AnalyticsData;
    expect(data.summary).toEqual({ visitors: 2, sessions: 3, pageviews: 4, previousVisitors: 0, active: 2 });
    expect(data.pages.find(page => page.path === "/")?.views).toBe(3);
    expect(data.devices.find(item => item.name === "mobile")?.count).toBe(2);
    expect(data.trend).toHaveLength(7);
    expect(data.trend.slice(0, -1).every(item => item.pageviews === 0)).toBe(true);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("keeps heartbeats separate from pageviews and expires active visitors after five minutes", async () => {
    await worker.fetch(event(), env);
    vi.setSystemTime(new Date("2026-12-11T12:06:00Z"));
    expect(((await (await getSummary()).json()) as AnalyticsData).summary.active).toBe(0);
    await worker.fetch(event({ type: "heartbeat" }), env);
    const data = await (await getSummary()).json() as AnalyticsData;
    expect(data.summary.active).toBe(1); expect(data.summary.pageviews).toBe(1);
    await worker.fetch(event({ type: "heartbeat", sessionId: crypto.randomUUID() }), env);
    expect(((await (await getSummary()).json()) as AnalyticsData).summary.sessions).toBe(1);
  });

  it("uses UTC period boundaries and reports visitors in the preceding period", async () => {
    vi.setSystemTime(new Date("2026-12-04T23:59:00Z")); await worker.fetch(event(), env);
    vi.setSystemTime(new Date("2026-12-05T00:00:00Z")); await worker.fetch(event({ sessionId: crypto.randomUUID() }), env);
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
    const data = await (await getSummary()).json() as AnalyticsData;
    expect(data.summary.pageviews).toBe(1); expect(data.summary.previousVisitors).toBe(1);
    expect(data.trend[0].date).toBe("2026-12-05T00:00:00.000Z");
    const today = await (await getSummary("1")).json() as AnalyticsData;
    expect(today.trend).toHaveLength(13); expect(today.summary.pageviews).toBe(0);
  });

  it("rejects unauthorized reads, foreign origins, admin pages and paths containing private queries", async () => {
    expect((await getSummary("7", "wrong-key")).status).toBe(401);
    expect((await getSummary("7", "")).status).toBe(401);
    expect((await getSummary("999")).status).toBe(400);
    expect((await worker.fetch(event({}, "https://foreign.test"), env)).status).toBe(403);
    for (const path of ["/analytics", "/?lineNumber=01234567890", "/tickets/private-id"]) expect((await worker.fetch(event({ path }), env)).status).toBe(400);
    expect((await worker.fetch(event({ visitorId: "phone-number" }), env)).status).toBe(400);
    expect(((await (await getSummary()).json()) as AnalyticsData).summary.pageviews).toBe(0);
  });

  it("does not add views to a session owned by a different visitor", async () => {
    await worker.fetch(event(), env);
    await worker.fetch(event({ visitorId: crypto.randomUUID(), path: "/tickets" }), env);
    const data = await (await getSummary()).json() as AnalyticsData;
    expect(data.summary.pageviews).toBe(1); expect(data.summary.visitors).toBe(1);
  });

  it("fails closed without configuration while keeping the app shell available", async () => {
    delete env.ANALYTICS_DB;
    expect((await worker.fetch(event(), env)).status).toBe(503);
    expect((await getSummary()).status).toBe(503);
    delete env.ANALYTICS_ADMIN_TOKEN;
    expect((await getSummary()).status).toBe(503);
    expect(await (await worker.fetch(new Request("https://sanad.test/"), env)).text()).toBe("app shell");
  });

  it("deletes traffic older than 90 days without removing recent sessions", async () => {
    vi.setSystemTime(new Date("2026-08-01T12:00:00Z")); await worker.fetch(event(), env);
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z")); await worker.fetch(event({ sessionId: crypto.randomUUID() }), env);
    await worker.scheduled({}, env);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM pageviews").get()?.count).toBe(1);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM sessions").get()?.count).toBe(1);
  });
});

describe("private admin page", () => {
  it("serves only the login form before authentication, including trailing and nested paths", async () => {
    for (const path of ["/analytics", "/analytics/", "/analytics/anything", "/analytics/login"]) {
      const response = await worker.fetch(new Request(`https://sanad.test${path}`), env);
      const html = await response.text();
      expect(response.status).toBe(200);
      expect(html).toContain("دخول خاص");
      expect(html).toContain('autocomplete="current-password"');
      expect(html).not.toContain("app shell");
      expect(html).not.toContain("معاينة تجريبية");
      expect(html).not.toContain(SECRET);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    }
  });

  it("issues a private opaque session after correct login and grants both page and API access", async () => {
    const response = await login();
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/analytics");
    const setCookie = response.headers.get("Set-Cookie")!;
    expect(setCookie).toContain("__Host-sanad-admin=");
    for (const flag of ["Secure", "HttpOnly", "SameSite=Strict", "Max-Age=3600"]) expect(setCookie).toContain(flag);
    expect(setCookie).not.toContain(SECRET);
    const cookie = setCookie.split(";")[0];
    const page = await privateRequest("/analytics", cookie);
    expect(await page.text()).toBe("app shell");
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await privateRequest("/api/analytics/summary?days=7", cookie)).status).toBe(200);
    const stored = sqlite.prepare("SELECT token_hash FROM admin_sessions").get()!;
    expect(stored.token_hash).not.toBe(cookie.split("=")[1]);
  });

  it("rejects incorrect and empty passwords without creating sessions", async () => {
    const response = await login("wrong");
    expect(response.status).toBe(401);
    expect(await response.text()).toContain("كلمة السر غير صحيحة");
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect((await login("")).status).toBe(400);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM admin_sessions").get()?.count).toBe(0);
  });

  it("rejects forged and unknown cookies", async () => {
    for (const cookie of ["__Host-sanad-admin=forged", `__Host-sanad-admin=${"a".repeat(43)}`]) {
      expect((await privateRequest("/api/analytics/summary", cookie)).status).toBe(401);
      expect(await (await privateRequest("/analytics", cookie)).text()).toContain("دخول خاص");
    }
    expect((await worker.fetch(new Request("https://sanad.test/api/analytics/summary", { headers: { Authorization: `Bearer ${SECRET}` } }), env)).status).toBe(401);
  });

  it("expires sessions after one hour and invalidates them when the password changes", async () => {
    const cookie = (await login()).headers.get("Set-Cookie")!.split(";")[0];
    vi.setSystemTime(new Date("2026-12-11T13:00:00Z"));
    expect((await privateRequest("/api/analytics/summary", cookie)).status).toBe(401);
    vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
    env.ANALYTICS_ADMIN_TOKEN = "changed-password";
    expect((await privateRequest("/api/analytics/summary", cookie)).status).toBe(401);
  });

  it("revokes the session on logout so even replaying the old cookie fails", async () => {
    const cookie = (await login()).headers.get("Set-Cookie")!.split(";")[0];
    const response = await worker.fetch(new Request("https://sanad.test/analytics/logout", {
      method: "POST", headers: { Cookie: cookie, Origin: "https://sanad.test" },
    }), env);
    expect(response.status).toBe(303);
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await privateRequest("/api/analytics/summary", cookie)).status).toBe(401);
    expect(await (await privateRequest("/analytics", cookie)).text()).toContain("دخول خاص");
  });

  it("rejects cross-origin login and logout requests", async () => {
    expect((await login(SECRET, "https://foreign.test")).status).toBe(403);
    const cookie = (await login()).headers.get("Set-Cookie")!.split(";")[0];
    const response = await worker.fetch(new Request("https://sanad.test/analytics/logout", {
      method: "POST", headers: { Cookie: cookie, Origin: "https://foreign.test" },
    }), env);
    expect(response.status).toBe(403);
    expect((await privateRequest("/api/analytics/summary", cookie)).status).toBe(200);
  });

  it("limits incorrect attempts for 15 minutes without storing the IP address", async () => {
    for (let i = 0; i < 5; i++) expect((await login("wrong")).status).toBe(401);
    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("900");
    expect(sqlite.prepare("SELECT key FROM admin_login_attempts").get()?.key).not.toContain("192.0.2.1");
    expect((await login(SECRET, "https://sanad.test", "192.0.2.2")).status).toBe(303);
    vi.setSystemTime(new Date("2026-12-11T12:15:00Z"));
    expect((await login()).status).toBe(303);
  });

  it("keeps anonymous visitor collection and public pages available", async () => {
    expect((await worker.fetch(event(), env)).status).toBe(202);
    expect(await (await worker.fetch(new Request("https://sanad.test/"), env)).text()).toBe("app shell");
    expect((await privateRequest("/api/analytics/summary", "")).status).toBe(401);
  });
});
