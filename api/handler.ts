import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createD1Database } from "../server/d1.js";
import { handleVercelRequest } from "../server/vercel.js";

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, CLOUDFLARE_API_TOKEN, ANALYTICS_ADMIN_TOKEN } = process.env;
const database = CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_D1_DATABASE_ID && CLOUDFLARE_API_TOKEN
  ? createD1Database(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, CLOUDFLARE_API_TOKEN) : undefined;
let shell: Promise<string> | undefined;

export default {
  fetch(request: Request) {
    return handleVercelRequest(request, {
      ANALYTICS_DB: database, ANALYTICS_ADMIN_TOKEN,
      ASSETS: { fetch: async () => {
        shell ??= readFile(join(process.cwd(), "dist", "index.html"), "utf8");
        return new Response(await shell, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      } },
    });
  },
};
