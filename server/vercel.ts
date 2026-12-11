import worker from "../worker/index.js";
import type { Env } from "../worker/types";

/** Rewrites carry the original path; preserve its query and origin for CSRF checks. */
export async function handleVercelRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.searchParams.get("__sanad_path");
  url.searchParams.delete("__sanad_path");
  if (path !== null) url.pathname = path;
  if (!(url.pathname === "/analytics" || url.pathname.startsWith("/analytics/") || url.pathname.startsWith("/api/analytics/"))) {
    return new Response("Not found", { status: 404 });
  }
  const headers = new Headers(request.headers);
  // Vercel sets this header at its edge; never trust a caller's Cloudflare header.
  headers.set("CF-Connecting-IP", headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "unknown");
  const forwarded = new Request(url, {
    method: request.method, headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
  });
  return worker.fetch(forwarded, { ...env, country: headers.get("x-vercel-ip-country") || "XX" });
}
