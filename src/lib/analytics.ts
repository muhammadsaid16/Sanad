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
