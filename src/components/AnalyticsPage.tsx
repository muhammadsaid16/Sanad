import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, ArrowDownToLine, ArrowLeft, ArrowUpLeft, BarChart3, CalendarDays,
  Check, ChevronDown, CircleHelp, Eye, FileImage, FileText, Globe2, Home,
  Info, Link2, LockKeyhole, LogOut, Monitor, RefreshCw, Settings2,
  ShieldCheck, Smartphone, Tablet, Ticket, Users, X,
} from "lucide-react";
import { demoAnalytics, PAGE_LABELS, type AnalyticsBreakdown, type AnalyticsData, type AnalyticsPeriod } from "../lib/analytics";
import "../styles/analytics.css";

const number = new Intl.NumberFormat("en-US");
const format = (value: number) => number.format(value);
const percent = (value: number, total: number) => total ? Math.round(value / total * 100) : 0;
const deviceLabels: Record<string, string> = { mobile: "موبايل", desktop: "كمبيوتر", tablet: "تابلت" };
const sourceLabels: Record<string, string> = { direct: "زيارة مباشرة", other: "مصادر أخرى" };
function countryLabel(code: string) {
  if (code === "other") return "دول أخرى";
  if (code === "XX") return "غير معروف";
  try { return new Intl.DisplayNames(["ar"], { type: "region" }).of(code) || code; } catch { return code; }
}

function Panel({ title, subtitle, icon, children, className = "", action }: {
  title: string; subtitle?: string; icon?: ReactNode; children: ReactNode; className?: string; action?: ReactNode;
}) {
  return <section className={`an-panel ${className}`}>
    <header className="an-panel-heading"><div><h2>{icon}{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
    {children}
  </section>;
}

function TrafficChart({ data }: { data: AnalyticsData }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(768);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.max(200, entries[0].contentRect.width)));
    if (chartRef.current) observer.observe(chartRef.current);
    return () => observer.disconnect();
  }, []);
  const [metric, setMetric] = useState<"visitors" | "pageviews">("visitors");
  const [selected, setSelected] = useState<number | null>(null);
  const points = data.trend;
  const selectedPoint = selected === null ? undefined : points[selected];
  const maximum = Math.max(...points.map(point => point[metric]), 4);
  const ceiling = Math.ceil(maximum / 4) * 4;
  const end = width - 20;
  const x = (i: number) => 44 + i / Math.max(points.length - 1, 1) * (end - 44);
  const y = (value: number) => 204 - value / ceiling * 176;
  const line = points.map((point, i) => `${x(i)},${y(point[metric])}`).join(" ");
  const label = (date: string) => new Date(date).toLocaleString("ar-EG", data.period === 1
    ? { hour: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
  const indexes = [...new Set([0, Math.floor((points.length - 1) / 3), Math.floor((points.length - 1) * 2 / 3), points.length - 1])];
  return <Panel title="حركة الزيارات" subtitle={data.period === 1 ? "توزيع الزيارات على ساعات اليوم · UTC" : "تطور نشاط الزوار خلال الفترة المحددة · UTC"} className="an-traffic"
    action={<div className="an-segments" aria-label="مقياس الرسم البياني">{([['visitors', 'الزوار'], ['pageviews', 'المشاهدات']] as const).map(([value, title]) =>
      <button key={value} type="button" aria-pressed={metric === value} onClick={() => { setMetric(value); setSelected(null); }}>{title}</button>)}</div>}>
    <div className="an-chart-meta"><span><i />{metric === "visitors" ? `الزوار الفريدون ${data.period === 1 ? "بالساعة" : "يوميًا"}` : "مشاهدات الصفحات"}</span>
      <output aria-live="polite">{selectedPoint ? `${label(selectedPoint.date)} · ${format(selectedPoint[metric])} ${metric === "visitors" ? "زائر" : "مشاهدة"}` : "مرّر على الرسم لاستكشاف الأرقام"}</output></div>
    <div className="an-chart" dir="ltr" ref={chartRef}>
      <svg viewBox={`0 0 ${width} 248`} role="group" aria-label={`رسم ${metric === "visitors" ? "الزوار" : "المشاهدات"}؛ استخدم Tab لاستكشاف النقاط`}>
        {[0, 1, 2, 3, 4].map(i => <g key={i}><line x1="44" x2={end} y1={y(ceiling / 4 * i)} y2={y(ceiling / 4 * i)} className="an-grid-line" /><text x="30" y={y(ceiling / 4 * i) + 4} textAnchor="end">{format(ceiling / 4 * i)}</text></g>)}
        {points.length > 0 && <><polygon points={`44,204 ${line} ${x(points.length - 1)},204`} className="an-chart-fill" />
          <polyline points={line} className="an-chart-line" />
          {selectedPoint && <line x1={x(selected!)} x2={x(selected!)} y1="24" y2="204" className="an-chart-guide" />}
          {points.map((point, i) => <circle key={point.date} cx={x(i)} cy={y(point[metric])} r={selected === i ? 6 : 5}
            className={`an-chart-point ${selected === i ? 'is-selected' : ''}`} tabIndex={0}
            aria-label={`${label(point.date)}: ${format(point[metric])}`} onFocus={() => setSelected(i)} onMouseEnter={() => setSelected(i)} />)}
        </>}
        {indexes.filter(i => i >= 0).map(i => <text key={i} x={x(i)} y="238" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className="an-axis-label">{label(points[i].date)}</text>)}
      </svg>
    </div>
    {data.summary.pageviews === 0 && <p className="an-empty">لم تُسجّل زيارات في هذه الفترة. ستظهر هنا بعد أول زيارة للموقع.</p>}
    <details className="an-chart-table"><summary>عرض أرقام الرسم كجدول</summary><table><thead><tr><th>التاريخ (UTC)</th><th>الزوار</th><th>المشاهدات</th></tr></thead><tbody>{points.map(point => <tr key={point.date}><td>{label(point.date)}</td><td>{format(point.visitors)}</td><td>{format(point.pageviews)}</td></tr>)}</tbody></table></details>
  </Panel>;
}

function Breakdown({ items, labels, total, country = false }: { items: AnalyticsBreakdown[]; labels?: Record<string, string>; total: number; country?: boolean }) {
  if (!items.length) return <p className="an-empty">لا توجد زيارات في الفترة المحددة.</p>;
  return <ul className="an-breakdown">{items.map(({ name, count }, i) => <li key={name}>
    <div><span className="an-breakdown-name">{country && <span className="an-country-code">{name === "other" || name === "XX" ? <Globe2 size={14} /> : name}</span>}{country ? countryLabel(name) : labels?.[name] || name}</span><span><b>{format(count)}</b><small>{percent(count, total)}%</small></span></div>
    <div className="an-bar-track"><span className={`an-bar-${Math.min(i, 3)}`} style={{ width: `${percent(count, total)}%` }} /></div>
  </li>)}</ul>;
}

export function AnalyticsPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>(7);
  const [token, setToken] = useState("");
  const [credential, setCredential] = useState("");
  const [live, setLive] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [metricSort, setMetricSort] = useState<"views" | "visitors">("views");
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const data = token ? live : demoAnalytics(period);
  const isDemo = !token;

  useEffect(() => {
    const previous = document.title;
    document.title = "إحصائيات الزوار | سند";
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.append(meta);
    return () => { document.title = previous; meta.remove(); };
  }, []);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/analytics/summary?days=${period}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal, cache: "no-store" });
        if (response.status === 401) throw new Error("كلمة السر غير صحيحة. افتح إعدادات الربط وأدخل كلمة السر الصحيحة.");
        if (response.status === 503 || !response.headers.get("content-type")?.includes("application/json")) throw new Error("تجميع الزيارات لم يُفعّل على الخادم بعد. أكمل إعداد Cloudflare الموضح في دليل المشروع، ثم أعد المحاولة.");
        if (!response.ok) throw new Error("تعذر تحميل الإحصائيات. تحقق من اتصالك ثم أعد المحاولة.");
        const payload = await response.json() as AnalyticsData;
        if (!payload.summary || !Array.isArray(payload.trend)) throw new Error("استجابة الإحصائيات غير صالحة. تحقق من إعداد الخادم.");
        if (active) { setLive(payload); dialog.current?.close(); setCredential(""); }
      } catch (reason) {
        if (active && !controller.signal.aborted) { setLive(null); setError(reason instanceof Error ? reason.message : "تعذر الاتصال بالخادم."); }
      } finally { if (active) setLoading(false); }
    }
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60_000);
    return () => { active = false; controller.abort(); window.clearInterval(timer); };
  }, [period, token, refresh]);

  function exportReport() {
    if (!data) return;
    const rows = [["التاريخ (UTC)", "الزوار", "مشاهدات الصفحات"], ...data.trend.map(item => [item.date, item.visitors, item.pageviews])];
    const blob = new Blob(["\uFEFF", rows.map(row => row.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url;
    link.download = `sanad-${isDemo ? "demo" : "analytics"}-${period}days-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(isDemo ? "تم تنزيل تقرير المعاينة التجريبي." : "تم تنزيل تقرير الزيارات.");
  }

  const summary = data?.summary;
  const change = summary?.previousVisitors ? Math.round((summary.visitors - summary.previousVisitors) / summary.previousVisitors * 1000) / 10 : null;
  const sessions = summary?.sessions || 0;
  const deviceItems = data?.devices || [];
  const deviceTotal = deviceItems.reduce((sum, item) => sum + item.count, 0);
  const mobileShare = percent(deviceItems.find(item => item.name === "mobile")?.count || 0, deviceTotal);
  const desktopShare = percent(deviceItems.find(item => item.name === "desktop")?.count || 0, deviceTotal);
  const pages = (data?.pages || []).filter(item => `${PAGE_LABELS[item.path] || ""} ${item.path}`.includes(search)).sort((a, b) => b[metricSort] - a[metricSort]);
  const rail = [{ path: "/", label: "الرئيسية", icon: Home }, { path: "/evidence", label: "السجل", icon: FileImage }, { path: "/tickets", label: "الشكاوى", icon: Ticket }, { path: "/export", label: "ملف PDF", icon: FileText }, { path: "/analytics", label: "إحصائيات الزوار", icon: BarChart3 }, { path: "/settings", label: "الخطوط", icon: Settings2 }];

  return <div className="analytics-page" dir="rtl">
    <a href="#analytics-main" className="an-skip">تخطَّ إلى المحتوى</a>
    <aside className="an-rail" aria-label="القائمة الرئيسية">
      <a href="/" className="an-brand" aria-label="سند، الرئيسية"><ShieldCheck size={24} /></a>
      <nav>{rail.map(({ path, label, icon: Icon }) => <a key={path} href={path} aria-label={label} title={label} aria-current={path === "/analytics" ? "page" : undefined}><Icon size={21} /><span>{label}</span></a>)}</nav>
      <button className="an-rail-help" type="button" aria-label="عن الإحصائيات والخصوصية" title="عن الإحصائيات والخصوصية" onClick={() => document.getElementById("analytics-privacy")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}><CircleHelp size={20} /></button>
    </aside>
    <main id="analytics-main" className="an-main" tabIndex={-1}>
      <div className="an-toolbar"><div className="an-breadcrumb"><span>مساحة سند</span><span>/</span><strong>إحصائيات الزوار</strong></div>
        <button type="button" className="an-admin" onClick={() => dialog.current?.showModal()}><span className="an-avatar"><ShieldCheck size={17} /></span><span>مساحة الإدارة<small>{isDemo ? "وضع المعاينة" : "دخول خاص"}</small></span><ChevronDown size={14} /></button>
      </div>
      <header className="an-page-heading"><div><span className="an-eyebrow">اعرف جمهورك أقرب</span><h1>إحصائيات الزوار<span className={`an-mode ${isDemo ? 'is-demo' : ''}`}><i />{isDemo ? "معاينة تجريبية" : "بيانات فعلية"}</span></h1><p>مين زار سند، وصل منين، وإيه الصفحات اللي اهتم بيها.</p></div>
        <div className="an-heading-actions"><button type="button" className="an-button an-icon-button" aria-label="تحديث الإحصائيات" title="تحديث الإحصائيات" disabled={loading} onClick={() => { setRefresh(value => value + 1); if (isDemo) setNotice("تم تحديث المعاينة. الأرقام المعروضة تجريبية."); }}><RefreshCw size={17} /></button>
          <button type="button" className="an-button an-button-primary" onClick={exportReport} disabled={!data || loading}><ArrowDownToLine size={17} />تصدير التقرير</button></div>
      </header>

      {isDemo && <div className="an-demo-banner"><span className="an-banner-icon"><Info size={18} /></span><div><strong>الصورة كاملة، في مكان واحد.</strong><p>أنت بتشوف بيانات تجريبية لتجربة اللوحة. اربط الإحصائيات عشان تتابع زوار موقعك الحقيقيين.</p></div><button type="button" onClick={() => dialog.current?.showModal()}>ربط الإحصائيات<Link2 size={15} /></button></div>}

      <div className="an-filters"><div className="an-periods" aria-label="الفترة الزمنية">{([[1, "اليوم"], [7, "آخر ٧ أيام"], [30, "آخر ٣٠ يوم"]] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={period === value} onClick={() => { if (value !== period) { setLive(null); setPeriod(value); } }}>{label}</button>)}</div>
        <span className="an-date"><CalendarDays size={15} />{new Date(Date.now() - (period - 1) * 86400000).toLocaleDateString("ar-EG", { day: "numeric", month: "short", timeZone: "UTC" })}<span>—</span>{new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</span>
      </div>
      {notice && <div className="an-notice" role="status"><Check size={16} />{notice}<button type="button" aria-label="إغلاق التنبيه" onClick={() => setNotice("")}><X size={16} /></button></div>}
      {error && <div className="an-error" role="alert"><Info size={18} /><p>{error}</p><button type="button" className="an-button" onClick={() => setRefresh(value => value + 1)}>إعادة المحاولة</button></div>}

      {(!data && loading) ? <div className="an-loading" role="status"><span>جاري تحميل إحصائيات الزوار…</span>{[0, 1, 2, 3].map(i => <div key={i} />)}</div> : data && <>
        <div className="an-stat-grid">
          <article className="an-stat"><div><span className="an-stat-icon is-blue"><Users size={19} /></span><span>الزوار الفريدون</span><span title="عدد المتصفحات المختلفة خلال الفترة. قد يُحسب الشخص أكثر من مرة عند استخدام أجهزة متعددة."><Info size={14} /></span></div><strong>{format(summary!.visitors)}</strong><p className={change !== null && change < 0 ? "an-change-negative" : "an-change-positive"}>{change !== null ? <><ArrowUpLeft size={14} /><b dir="ltr">{change > 0 ? "+" : ""}{change}%</b><span>عن الفترة السابقة</span></> : <span>لا توجد فترة سابقة للمقارنة</span>}</p></article>
          <article className="an-stat"><div><span className="an-stat-icon is-violet"><Globe2 size={19} /></span><span>إجمالي الزيارات</span><span title="تبدأ زيارة جديدة بعد ٣٠ دقيقة من عدم النشاط، أو عند فتح جلسة متصفح جديدة."><Info size={14} /></span></div><strong>{format(summary!.sessions)}</strong><p>الزائر ممكن يرجع في أكثر من زيارة</p></article>
          <article className="an-stat"><div><span className="an-stat-icon is-amber"><Eye size={19} /></span><span>مشاهدات الصفحات</span><span title="كل فتح لصفحة أو انتقال داخل الموقع يُحتسب مشاهدة."><Info size={14} /></span></div><strong>{format(summary!.pageviews)}</strong><p><b>{sessions ? (summary!.pageviews / sessions).toFixed(1) : "0"}</b> صفحة لكل زيارة في المتوسط</p></article>
          <article className="an-stat an-stat-live"><div><span className="an-stat-icon is-green"><Activity size={19} /></span><span>متواجدون الآن</span><span className="an-live-indicator"><i />{isDemo ? "تجريبي" : "مباشر"}</span></div><strong>{format(summary!.active)}<small>زائر</small></strong><p><span className="an-live-dot" />نشطوا خلال آخر ٥ دقائق</p></article>
        </div>
        <div className="an-upper-grid"><TrafficChart key={period} data={data} />
          <Panel title="الأجهزة المستخدمة" subtitle="بيزوروا سند من إيه؟" className="an-devices">
            <div className="an-donut" role="img" aria-label={deviceItems.map(item => `${deviceLabels[item.name] || item.name}: ${percent(item.count, deviceTotal)}%`).join("، ")} style={{ background: deviceTotal ? `conic-gradient(var(--an-blue) 0 ${mobileShare}%, var(--an-violet) ${mobileShare}% ${mobileShare + desktopShare}%, var(--an-pale) ${mobileShare + desktopShare}% 100%)` : 'var(--an-border)' }}><div><strong>{format(deviceTotal)}</strong><span>زيارة</span></div></div>
            <ul className="an-device-legend">{deviceItems.map(({ name, count }) => { const Icon = name === "mobile" ? Smartphone : name === "tablet" ? Tablet : Monitor; return <li key={name}><span><i className={`an-bar-${name === "mobile" ? 0 : name === "desktop" ? 1 : 2}`} /><Icon size={16} />{deviceLabels[name] || name}</span><span><b>{percent(count, deviceTotal)}%</b><small>{format(count)}</small></span></li>; })}</ul>
          </Panel>
        </div>
        <div className="an-lower-grid"><Panel title="أكثر الصفحات زيارة" subtitle="المحتوى اللي بيلفت انتباه جمهورك" className="an-pages" action={<span className="an-count-badge">{data.pages.length} صفحات</span>}>
          <div className="an-table-tools"><input type="search" aria-label="البحث في الصفحات" placeholder="ابحث عن صفحة…" value={search} onChange={event => setSearch(event.target.value)} /><label>ترتيب حسب<select aria-label="ترتيب الصفحات" value={metricSort} onChange={event => setMetricSort(event.target.value as "views" | "visitors")}><option value="views">المشاهدات</option><option value="visitors">الزوار</option></select></label></div>
          <div className="an-table-wrap"><table className="an-pages-table"><thead><tr><th>الصفحة</th><th>المشاهدات</th><th>الزوار</th><th>النسبة</th></tr></thead><tbody>{pages.map((page, i) => <tr key={page.path}><td><span className="an-page-number">{i + 1 < 10 ? `0${i + 1}` : i + 1}</span><span><b>{PAGE_LABELS[page.path] || page.path}</b><small dir="ltr">{page.path}</small></span></td><td>{format(page.views)}</td><td>{format(page.visitors)}</td><td><span className="an-table-share"><span><i style={{ width: `${percent(page.views, summary!.pageviews)}%` }} /></span>{percent(page.views, summary!.pageviews)}%</span></td></tr>)}</tbody></table></div>
          {!pages.length && <p className="an-empty">{search ? "مفيش صفحة مطابقة للبحث. جرّب اسم تاني." : "ستظهر الصفحات هنا بعد تسجيل الزيارات."}</p>}
          <div className="an-table-foot"><Eye size={14} />إجمالي {format(summary!.pageviews)} مشاهدة خلال الفترة المحددة</div>
        </Panel>
        <div className="an-side-panels"><Panel title="مصادر الزيارات" subtitle="الزوار وصلوا لك منين؟" icon={<Link2 size={17} />}><Breakdown items={data.sources} total={data.sources.reduce((sum, item) => sum + item.count, 0)} labels={sourceLabels} /></Panel>
          <Panel title="أين يتواجد زوارك؟" subtitle="الزيارات حسب الدولة" icon={<Globe2 size={17} />}><Breakdown items={data.countries} total={data.countries.reduce((sum, item) => sum + item.count, 0)} country /></Panel></div>
        </div>
      </>}
      <footer className="an-footer" id="analytics-privacy"><span><LockKeyhole size={15} />نقيس الزيارات فقط. بيانات الخطوط والشكاوى والصور تبقى على أجهزة أصحابها.</span><span>{isDemo ? "بيانات تجريبية للتوضيح" : live ? `آخر تحديث ${new Date(live.generatedAt).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })} · تحديث كل دقيقة` : "لم يتم الاتصال بعد"}</span></footer>
      <a className="an-back" href="/">العودة لمساحة سند<ArrowLeft size={15} /></a>
    </main>
    <dialog className="an-dialog" ref={dialog}><div className="an-dialog-heading"><span className="an-stat-icon is-blue"><LockKeyhole size={22} /></span><button type="button" aria-label="إغلاق إعدادات الربط" onClick={() => dialog.current?.close()}><X size={20} /></button></div><h2>إحصائياتك، ليك أنت بس.</h2><p>أدخل كلمة السر لعرض الزيارات الفعلية. تظل كلمة السر في ذاكرة الصفحة فقط وتنتهي الجلسة عند إغلاقها أو إعادة تحميلها.</p>
      <form onSubmit={event => { event.preventDefault(); if (credential.trim()) { setLive(null); setToken(credential.trim()); setRefresh(value => value + 1); } }}><label htmlFor="analytics-key">كلمة السر</label><input id="analytics-key" type="password" autoComplete="current-password" required value={credential} onChange={event => setCredential(event.target.value)} placeholder="أدخل كلمة السر" />{error && <p className="an-dialog-error" role="alert">{error}</p>}<button type="submit" className="an-button an-button-primary" disabled={loading}>{loading ? "جاري الاتصال…" : "عرض الإحصائيات الفعلية"}<ArrowLeft size={16} /></button></form>
      <p className="an-dialog-note"><Info size={15} />يلزم تفعيل تجميع الزيارات على Cloudflare أولًا. خطوات الإعداد في ملف README بالمشروع.</p>
      {token && <button type="button" className="an-demo-return" onClick={() => { setToken(""); setCredential(""); setLive(null); setError(""); setLoading(false); dialog.current?.close(); }}><LogOut size={16} />تسجيل الخروج والعودة للمعاينة</button>}
    </dialog>
  </div>;
}
