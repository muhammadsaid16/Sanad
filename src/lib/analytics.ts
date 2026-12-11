export type AnalyticsPeriod = 1 | 7 | 30;
export interface AnalyticsBreakdown { name: string; count: number }
export interface AnalyticsData {
  generatedAt: number;
  period: AnalyticsPeriod;
  summary: { visitors: number; sessions: number; pageviews: number; active: number; previousVisitors: number };
  trend: { date: string; visitors: number; pageviews: number }[];
  pages: { path: string; views: number; visitors: number }[];
  devices: AnalyticsBreakdown[];
  sources: AnalyticsBreakdown[];
  countries: AnalyticsBreakdown[];
}

export const PAGE_LABELS: Record<string, string> = {
  "/": "الرئيسية", "/evidence": "سجل الأدلة", "/tickets": "متابعة الشكاوى",
  "/export": "ملف PDF", "/settings": "بيانات الخطوط",
  "/v1": "معاينة التصميم الأول", "/v2": "معاينة التصميم الثاني", "/v3": "معاينة التصميم الثالث",
};

export function demoAnalytics(period: AnalyticsPeriod): AnalyticsData {
  const now = new Date();
  const daily = [92, 115, 108, 141, 126, 168, 153, 121, 146, 132, 171, 158, 186, 164, 143, 173, 156, 197, 184, 213, 192, 174, 186, 169, 205, 182, 231, 214, 267, 243];
  const count = period === 1 ? now.getUTCHours() + 1 : period;
  const trend = Array.from({ length: count }, (_, i) => {
    const date = new Date(now);
    if (period === 1) date.setUTCHours(i, 0, 0, 0);
    else { date.setUTCDate(date.getUTCDate() - count + i + 1); date.setUTCHours(0, 0, 0, 0); }
    const visitors = period === 1 ? [4, 3, 2, 1, 2, 5, 8, 12, 18, 21, 17, 25, 28, 22, 31, 26, 24, 29, 34, 28, 23, 17, 12, 8][i] : daily[30 - count + i];
    return { date: date.toISOString(), visitors, pageviews: Math.round(visitors * 2.4) };
  });
  const pageviews = trend.reduce((sum, item) => sum + item.pageviews, 0);
  const visitors = Math.round(trend.reduce((sum, item) => sum + item.visitors, 0) * 0.86);
  const sessions = Math.round(visitors * 1.23);
  const split = (names: string[], portions: number[], total: number) => {
    let remaining = total;
    return names.map((name, i) => { const count = i === names.length - 1 ? remaining : Math.round(total * portions[i]); remaining -= count; return { name, count }; });
  };
  return {
    period, generatedAt: Date.now(),
    summary: { visitors, sessions, pageviews, active: 12, previousVisitors: Math.round(visitors / 1.186) }, trend,
    pages: split(["/", "/evidence", "/tickets", "/export", "/settings"], [0.43, 0.24, 0.16, 0.1, 0.07], pageviews)
      .map(({ name: path, count: views }) => ({ path, views, visitors: Math.min(visitors, Math.round(views * 0.69)) })),
    devices: split(["mobile", "desktop", "tablet"], [0.68, 0.27, 0.05], sessions),
    sources: split(["direct", "google.com", "facebook.com", "other"], [0.46, 0.31, 0.17, 0.06], sessions),
    countries: split(["EG", "SA", "AE", "other"], [0.83, 0.09, 0.05, 0.03], sessions),
  };
}

/** Anonymous traffic only. Line profiles, tickets, photos and query strings never leave the device. */
export function startVisitorTracking() {
  if (navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  let previousPath = "";
  let currentPath = "";
  function send(type: "pageview" | "heartbeat") {
    if (document.visibilityState === "hidden") return;
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    if (!(path in PAGE_LABELS)) { currentPath = ""; previousPath = ""; return; }
    let eventType = type === "heartbeat" && !currentPath ? "pageview" : type;
    if (eventType === "pageview" && path === previousPath) return;
    try {
      const visitorId = localStorage.getItem("sanad-visitor-id") || crypto.randomUUID();
      localStorage.setItem("sanad-visitor-id", visitorId);
      const saved = JSON.parse(sessionStorage.getItem("sanad-visit") || "null") as { id: string; lastSeen: number } | null;
      const sessionId = saved && Date.now() - saved.lastSeen < 30 * 60_000 ? saved.id : crypto.randomUUID();
      if (eventType === "heartbeat" && sessionId !== saved?.id) eventType = "pageview";
      sessionStorage.setItem("sanad-visit", JSON.stringify({ id: sessionId, lastSeen: Date.now() }));
      let source = "direct";
      try { const referrer = new URL(document.referrer); if (referrer.origin !== location.origin) source = referrer.hostname; } catch { /* Direct visit. */ }
      const device = /iPad|Tablet/i.test(navigator.userAgent) ? "tablet" : /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop";
      currentPath = path;
      if (eventType === "pageview") previousPath = path;
      void fetch("/api/analytics/event", {
        method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
        body: JSON.stringify({ type: eventType, eventId: crypto.randomUUID(), visitorId, sessionId, path, source, device }),
      }).catch(() => undefined);
    } catch { /* Storage restrictions or offline analytics must never block the app. */ }
  }
  const onNavigation = () => send("pageview");
  const onHeartbeat = () => send("heartbeat");
  send("pageview");
  window.addEventListener("popstate", onNavigation);
  window.addEventListener("sanad:navigation", onNavigation);
  document.addEventListener("visibilitychange", onHeartbeat);
  const interval = window.setInterval(onHeartbeat, 60_000);
  return () => {
    window.removeEventListener("popstate", onNavigation);
    window.removeEventListener("sanad:navigation", onNavigation);
    document.removeEventListener("visibilitychange", onHeartbeat);
    window.clearInterval(interval);
  };
}
