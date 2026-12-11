import { describe, expect, it, vi } from "vitest";
import { createD1Database } from "./d1";

describe("D1 HTTP adapter", () => {
  it("keeps bound values separate from SQL and submits a batch in one request", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, result: [
      { success: true, results: [] }, { success: true, results: [] },
    ] }));
    const db = createD1Database("account", "database", "private-token", fetcher);
    const untrusted = "value'); DROP TABLE sessions; --";
    await db.batch([db.prepare("INSERT INTO sessions VALUES (?)").bind(untrusted), db.prepare("UPDATE sessions SET last_seen = ?").bind(123)]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/account/d1/database/database/query");
    expect(JSON.parse(options!.body as string)).toEqual({ batch: [
      { sql: "INSERT INTO sessions VALUES (?)", params: [untrusted] },
      { sql: "UPDATE sessions SET last_seen = ?", params: [123] },
    ] });
  });

  it("returns rows and null for an empty first result without mutating the base statement", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ success: true, result: [{ success: true, results: [{ count: 3 }] }] }))
      .mockResolvedValueOnce(Response.json({ success: true, result: [{ success: true, results: [] }] }));
    const db = createD1Database("a", "d", "t", fetcher);
    const base = db.prepare("SELECT ? AS count");
    expect(await base.bind(3).first()).toEqual({ count: 3 });
    expect(await base.first()).toBeNull();
    expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string).batch[0].params).toEqual([]);
  });

  it.each([
    [false, []], [true, []], [true, [{ success: false, results: [] }]], [true, [{ success: true }]],
  ])("rejects failed or incomplete query results (%s)", async (success, result) => {
    const db = createD1Database("a", "d", "t", vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success, result })));
    await expect(db.prepare("SELECT 1").all()).rejects.toThrow("Analytics database query failed");
  });

  it("does not expose upstream response details or credentials on HTTP errors", async () => {
    const db = createD1Database("a", "d", "private-token", vi.fn<typeof fetch>().mockResolvedValue(new Response("sensitive details", { status: 403 })));
    await expect(db.prepare("SELECT 1").first()).rejects.toThrow(/^Analytics database unavailable$/);
  });
});
