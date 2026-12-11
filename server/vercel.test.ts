import { describe, expect, it, vi } from "vitest";
import worker from "../worker/index";
import { handleVercelRequest } from "./vercel";

describe("Vercel request adapter", () => {
  it("preserves the original route, period, origin and POST body while replacing spoofable Cloudflare metadata", async () => {
    const spy = vi.spyOn(worker, "fetch").mockResolvedValueOnce(new Response("ok"));
    await handleVercelRequest(new Request("https://sanad.vercel.app/api/handler?__sanad_path=/analytics/login&days=30", {
      method: "POST", body: "password=sample", headers: {
        Origin: "https://sanad.vercel.app", "CF-Connecting-IP": "spoofed", "x-vercel-forwarded-for": "192.0.2.1", "x-vercel-ip-country": "EG",
      },
    }), { ASSETS: { fetch: async () => new Response("shell") } });
    const [request, env] = spy.mock.calls[0];
    expect(request.url).toBe("https://sanad.vercel.app/analytics/login?days=30");
    expect(request.headers.get("Origin")).toBe("https://sanad.vercel.app");
    expect(request.headers.get("CF-Connecting-IP")).toBe("192.0.2.1");
    expect(await request.text()).toBe("password=sample");
    expect(env.country).toBe("EG");
    spy.mockRestore();
  });

  it("keeps guest dashboard requests and APIs protected on Vercel", async () => {
    const env = { ANALYTICS_ADMIN_TOKEN: "sample-secret", ANALYTICS_DB: { prepare: vi.fn(), batch: vi.fn() }, ASSETS: { fetch: async () => new Response("private shell") } };
    const page = await handleVercelRequest(new Request("https://sanad.vercel.app/api/handler?__sanad_path=/analytics"), env);
    expect(await page.text()).toContain("دخول خاص");
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");
    const response = await handleVercelRequest(new Request("https://sanad.vercel.app/api/handler?__sanad_path=/api/analytics/summary"), env);
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("sample-secret");
    expect((await handleVercelRequest(new Request("https://sanad.vercel.app/api/handler"), env)).status).toBe(404);
  });
});
