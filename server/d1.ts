import type { AnalyticsDatabase, Statement } from "../worker/types";

interface Query { sql: string; params: unknown[] }
interface QueryResult { success: boolean; results: unknown[] }

/** Keep parameterized queries and batches intact when accessing D1 from Vercel. */
export function createD1Database(accountId: string, databaseId: string, token: string, fetcher: typeof fetch = fetch): AnalyticsDatabase {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;
  async function query(batch: Query[]): Promise<QueryResult[]> {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ batch }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error("Analytics database unavailable");
    const data = await response.json() as { success?: boolean; result?: QueryResult[] };
    if (!data.success || !Array.isArray(data.result) || data.result.length !== batch.length ||
      data.result.some(item => !item.success || !Array.isArray(item.results))) {
      throw new Error("Analytics database query failed");
    }
    return data.result;
  }
  class D1Statement implements Statement {
    constructor(readonly sql: string, readonly params: unknown[] = []) {}
    bind(...values: unknown[]) { return new D1Statement(this.sql, values); }
    async all<T>() { return { results: (await query([this]))[0].results as T[] }; }
    async first<T>() { return (await this.all<T>()).results[0] ?? null; }
  }
  return {
    prepare: sql => new D1Statement(sql),
    batch: statements => query(statements.map(item => {
      if (!(item instanceof D1Statement)) throw new Error("Foreign database statement");
      return { sql: item.sql, params: item.params };
    })),
  };
}
