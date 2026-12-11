import type { Env } from "./types";

const COOKIE = "__Host-sanad-admin";
const SESSION_SECONDS = 3600;
const LOGIN_WINDOW = 15 * 60;
const MAX_FAILURES = 5;
const encoder = new TextEncoder();
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function keyedHash(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function passwordMatches(supplied: string, secret: string) {
  const [a, b] = await Promise.all([supplied, secret].map(value => crypto.subtle.digest("SHA-256", encoder.encode(value))));
  const first = new Uint8Array(a), second = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < first.length; i++) difference |= first[i] ^ second[i];
  return difference === 0;
}

function sessionToken(request: Request) {
  const token = (request.headers.get("Cookie") || "").split(";").map(item => item.trim())
    .find(item => item.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export async function hasAdminSession(request: Request, env: Env) {
  const token = sessionToken(request);
  if (!token || !env.ANALYTICS_ADMIN_TOKEN || !env.ANALYTICS_DB) return false;
  const hash = await keyedHash(`session:${token}`, env.ANALYTICS_ADMIN_TOKEN);
  const session = await env.ANALYTICS_DB.prepare("SELECT expires_at FROM admin_sessions WHERE token_hash = ?")
    .bind(hash).first<{ expires_at: number }>();
  return !!session && session.expires_at > nowSeconds();
}

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

function redirect(path: string, cookie?: string) {
  const headers = new Headers({ ...privateHeaders, Location: path });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

function loginPage(message = "", status = 200) {
  // Messages come only from static strings below, never from form values or URLs.
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#eef4fb"><title>دخول الإدارة | سند</title><link rel="icon" href="/sanad-mark.svg"><style>
@font-face{font-family:Sanad;src:url('/fonts/noto-sans-arabic.woff2') format('woff2');font-display:swap;font-weight:400 800}
*{box-sizing:border-box}body{margin:0;min-width:320px;min-height:100svh;display:grid;place-items:center;padding:24px;background:#eef4fb;color:#172a41;font-family:Sanad,sans-serif;line-height:1.6;color-scheme:light}main{width:100%;max-width:440px;padding:32px;border:1px solid #dbe5f0;border-radius:16px;background:#fff;box-shadow:0 16px 40px #2b42610c}.brand{display:flex;align-items:center;gap:12px;color:#315fd4;font-size:14px;font-weight:600}.brand img{width:40px;height:40px}h1{margin:24px 0 8px;font-size:30px;font-weight:600;line-height:36px;text-wrap:balance}p{margin:0;color:#5e7189;font-size:14px;text-wrap:pretty}form{display:grid;gap:12px;margin-top:24px}label{font-size:14px;font-weight:500}input{min-width:0;width:100%;min-height:48px;padding:12px;border:1px solid #dbe5f0;border-radius:8px;background:#f8fafc;color:#172a41;font:inherit;font-size:16px}button{min-height:48px;padding:8px 12px;border:1px solid #315fd4;border-radius:8px;background:#315fd4;color:#fff;font:inherit;font-size:16px;font-weight:600;cursor:pointer;transition:background-color .2s cubic-bezier(.22,1,.36,1)}button:hover{background:#244db5}button:active{transform:translateY(1px)}:where(input,button,a):focus-visible{outline:2px solid #315fd4;outline-offset:4px}.error{padding:12px;border:1px solid #efcece;border-radius:8px;background:#fff4f3;color:#a24444;font-size:14px}.note{margin-top:24px;font-size:12px}.back{display:inline-flex;min-height:44px;align-items:center;margin-top:12px;color:#315fd4;font-size:14px;text-decoration:none}.back:hover{text-decoration:underline}@media(max-width:440px){body{padding:16px}main{padding:24px}h1{font-size:24px;line-height:32px}}@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body><main><div class="brand"><img src="/sanad-mark.svg" alt="">سند · مساحة الإدارة</div><h1>دخول خاص</h1><p>أدخل كلمة السر للوصول لإحصائيات الموقع.</p><form action="/analytics/login" method="post"><label for="admin-password">كلمة السر</label><input id="admin-password" name="password" type="password" autocomplete="current-password" required maxlength="256" autofocus${message ? ' aria-invalid="true" aria-describedby="login-error"' : ""}>${message ? `<p id="login-error" class="error" role="alert">${message}</p>` : ""}<button type="submit">تسجيل الدخول</button></form><p class="note">هذه الصفحة خاصة بالإدارة. تنتهي جلسة الدخول بعد ساعة.</p><a class="back" href="/">العودة إلى سند ←</a></main></body></html>`;
  return new Response(html, { status, headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'", ...(status === 429 ? { "Retry-After": String(LOGIN_WINDOW) } : {}) } });
}

export async function handleAdminPage(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  if (request.method === "POST") {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return loginPage("تعذر التحقق من مصدر الطلب. افتح صفحة الدخول وحاول مجددًا.", 403);
    if (path === "/analytics/logout") {
      const token = sessionToken(request);
      if (token && env.ANALYTICS_DB && env.ANALYTICS_ADMIN_TOKEN) {
        await env.ANALYTICS_DB.batch([env.ANALYTICS_DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?")
          .bind(await keyedHash(`session:${token}`, env.ANALYTICS_ADMIN_TOKEN))]);
      }
      return redirect("/analytics/login", `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`);
    }
    if (path !== "/analytics/login") return loginPage("طلب غير صالح. استخدم نموذج تسجيل الدخول.", 405);
    if (!env.ANALYTICS_ADMIN_TOKEN || !env.ANALYTICS_DB) return loginPage("الدخول غير متاح حاليًا. أعد المحاولة لاحقًا.", 503);
    if (!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) return loginPage("استخدم نموذج تسجيل الدخول لإدخال كلمة السر.", 415);
    if (Number(request.headers.get("Content-Length")) > 4096) return loginPage("تعذر تسجيل الدخول. كلمة السر أطول من الحد المسموح.", 413);
    const body = await request.text();
    if (body.length > 4096) return loginPage("تعذر تسجيل الدخول. كلمة السر أطول من الحد المسموح.", 413);
    const password = new URLSearchParams(body).get("password");
    if (!password || password.length > 256) return loginPage("أدخل كلمة السر ثم حاول مجددًا.", 400);
    const now = nowSeconds();
    const key = await keyedHash(`login:${request.headers.get("CF-Connecting-IP") || "local"}`, env.ANALYTICS_ADMIN_TOKEN);
    const attempt = await env.ANALYTICS_DB.prepare("SELECT failures, window_started FROM admin_login_attempts WHERE key = ?")
      .bind(key).first<{ failures: number; window_started: number }>();
    if (attempt && attempt.window_started > now - LOGIN_WINDOW && attempt.failures >= MAX_FAILURES) return loginPage("محاولات دخول كثيرة. انتظر ١٥ دقيقة ثم حاول مجددًا.", 429);
    if (!await passwordMatches(password, env.ANALYTICS_ADMIN_TOKEN)) {
      await env.ANALYTICS_DB.batch([env.ANALYTICS_DB.prepare(`INSERT INTO admin_login_attempts (key, failures, window_started) VALUES (?, 1, ?)
        ON CONFLICT(key) DO UPDATE SET failures = CASE WHEN admin_login_attempts.window_started <= ? THEN 1 ELSE admin_login_attempts.failures + 1 END,
        window_started = CASE WHEN admin_login_attempts.window_started <= ? THEN excluded.window_started ELSE admin_login_attempts.window_started END`)
        .bind(key, now, now - LOGIN_WINDOW, now - LOGIN_WINDOW)]);
      return loginPage("كلمة السر غير صحيحة. حاول مجددًا.", 401);
    }
    const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await env.ANALYTICS_DB.batch([
      env.ANALYTICS_DB.prepare("DELETE FROM admin_login_attempts WHERE key = ?").bind(key),
      env.ANALYTICS_DB.prepare("INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)").bind(await keyedHash(`session:${token}`, env.ANALYTICS_ADMIN_TOKEN), now + SESSION_SECONDS),
    ]);
    return redirect("/analytics", `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}`);
  }
  if (request.method !== "GET" && request.method !== "HEAD") return loginPage("طلب غير صالح.", 405);
  if (!await hasAdminSession(request, env)) return loginPage();
  if (path === "/analytics/login") return redirect("/analytics");
  if (path === "/analytics/logout") return loginPage("استخدم زر تسجيل الخروج داخل اللوحة.", 405);
  const asset = await env.ASSETS.fetch(request);
  const response = new Response(asset.body, asset);
  for (const [name, value] of Object.entries(privateHeaders)) response.headers.set(name, value);
  return response;
}
