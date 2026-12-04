"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, BarChart3, Check, ChevronDown, CircleAlert,
  Clipboard, Clock3, FileCheck2, FileImage, FileText, Gauge, House, ImagePlus, LifeBuoy,
  LoaderCircle, LockKeyhole, Plus, Radio, Router, Settings2, ShieldCheck, Signal, Ticket, X,
} from "lucide-react";
import type { CSSProperties } from "react";
import {
  exportSanadBackup, restoreSanadBackup, sanadDb,
  type DiagnosticLog, type EvidencePhoto, type IncidentReport, type IssueType,
  type LineProfile, type ProviderType, type SupportTicket, type TicketStatus,
} from "@/src/db/sanad";

type View = "home" | "evidence" | "tickets" | "export" | "settings";
const providers: ProviderType[] = ["WE", "Vodafone", "Orange", "e&"];
const providerColors: Record<ProviderType, string> = { WE: "#79dbb2", Vodafone: "#f26472", Orange: "#ff9d45", "e&": "#a18aff" };
const issueLabels: Record<IssueType, string> = {
  unstable: "تقطيع متكرر", slow_speed: "بطء شديد في السرعة", quota_drain: "سحب غير منطقي للباقة",
  dead_line: "انقطاع كامل للخدمة", custom: "مشكلة مخصصة",
};
const photoCategoryLabels: Record<EvidencePhoto["category"], string> = {
  router_leds: "لمبات الراوتر", line_stats: "إحصاءات الخط", quota: "استهلاك الباقة", other: "صورة مرفقة",
};
const channelLabels = { call: "مكالمة هاتفية", chat: "محادثة إلكترونية", branch: "زيارة فرع" } as const;
const emptyDiagnostics: DiagnosticLog[] = [];
const emptyIncidents: IncidentReport[] = [];
const emptyTickets: SupportTicket[] = [];

function makeId() { return crypto.randomUUID(); }
function dateTime(timestamp: number) { return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp)); }
function shortDate(timestamp: number) { return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date(timestamp)); }
function hoursSince(timestamp: number, now: number) { return Math.max(0, (now - timestamp) / 3_600_000); }
function elapsedLabel(timestamp: number, now: number) {
  const hours = Math.floor(hoursSince(timestamp, now));
  if (hours < 24) return `${hours} ساعة`;
  const days = Math.floor(hours / 24);
  const remaining = hours % 24;
  return `${days} يوم${remaining ? ` و${remaining} ساعة` : ""}`;
}

export function SanadApp({ initialView = "home" }: { initialView?: View }) {
  const profileQuery = useLiveQuery(() => sanadDb.profiles.orderBy("createdAt").reverse().toArray(), []);
  const profiles = profileQuery ?? [];
  const [activeId, setActiveId] = useState("");
  const [view, setView] = useState<View>(initialView);
  const [modal, setModal] = useState<"profile" | "incident" | "ticket" | null>(null);
  const [toast, setToast] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [now, setNow] = useState(0);
  const closeModal = useCallback(() => setModal(null), []);
  const activeProfile = profiles.find((profile) => profile.id === activeId) ?? profiles[0];
  const lineId = activeProfile?.id;
  const diagnostics = useLiveQuery(() => lineId ? sanadDb.diagnostics.where("lineId").equals(lineId).sortBy("timestamp").then((items) => items.reverse()) : emptyDiagnostics, [lineId]) ?? emptyDiagnostics;
  const incidents = useLiveQuery(() => lineId ? sanadDb.incidents.where("lineId").equals(lineId).sortBy("createdAt").then((items) => items.reverse()) : emptyIncidents, [lineId]) ?? emptyIncidents;
  const tickets = useLiveQuery(() => lineId ? sanadDb.tickets.where("lineId").equals(lineId).sortBy("openedAt").then((items) => items.reverse()) : emptyTickets, [lineId]) ?? emptyTickets;
  const latestTest = diagnostics.find((entry) => entry.downloadMbps > 0);
  const averageSpeed = diagnostics.filter((entry) => entry.downloadMbps > 0).length
    ? diagnostics.filter((entry) => entry.downloadMbps > 0).reduce((sum, entry) => sum + entry.downloadMbps, 0) / diagnostics.filter((entry) => entry.downloadMbps > 0).length
    : 0;
  const openTickets = tickets.filter((ticket) => ticket.status !== "resolved");
  const escalationCount = openTickets.filter((ticket) => hoursSince(ticket.openedAt, now) >= 48 || ticket.status === "closed_unresolved").length;
  const accent = activeProfile ? providerColors[activeProfile.provider] : "#79dbb2";
  const complaintText = useMemo(() => buildComplaint(activeProfile, averageSpeed, diagnostics, incidents, tickets, now), [activeProfile, averageSpeed, diagnostics, incidents, tickets, now]);

  useEffect(() => {
    setNow(Date.now());
    const stored = window.localStorage.getItem("sanad-active-line");
    if (stored) setActiveId(stored);
    const syncOnline = () => setIsOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (activeProfile) {
      setActiveId(activeProfile.id);
      window.localStorage.setItem("sanad-active-line", activeProfile.id);
    }
  }, [activeProfile]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function runDiagnostic() {
    if (!activeProfile || isTesting) return;
    setIsTesting(true);
    setToast("");
    const startedAt = Date.now();
    const samples = await Promise.all(Array.from({ length: 10 }, async (_, index) => {
      const start = performance.now();
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      try {
        await fetch(`https://www.google.com/generate_204?sanad=${startedAt}-${index}`, { mode: "no-cors", cache: "no-store", signal: controller.signal });
        return performance.now() - start;
      } catch {
        return null;
      } finally {
        window.clearTimeout(timeout);
      }
    }));
    const valid = samples.filter((sample): sample is number => sample !== null);
    const deltas = valid.slice(1).map((sample, index) => Math.abs(sample - valid[index]));
    const pingMs = valid.length ? Math.round(valid.reduce((sum, sample) => sum + sample, 0) / valid.length) : 0;
    const jitterMs = deltas.length ? Math.round(deltas.reduce((sum, sample) => sum + sample, 0) / deltas.length) : 0;
    let downloadMbps = 0;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    try {
      const downloadStart = performance.now();
      const response = await fetch(`https://speed.cloudflare.com/__down?bytes=750000&sanad=${startedAt}`, { cache: "no-store", signal: controller.signal });
      const data = await response.arrayBuffer();
      const seconds = Math.max((performance.now() - downloadStart) / 1000, 0.001);
      downloadMbps = (data.byteLength * 8) / seconds / 1_000_000;
    } catch {
      downloadMbps = 0;
    } finally {
      window.clearTimeout(timeout);
    }
    const result: DiagnosticLog = {
      id: makeId(), lineId: activeProfile.id, timestamp: startedAt,
      downloadMbps: Number(downloadMbps.toFixed(1)), pingMs, jitterMs,
      packetLossPercent: Math.round(((10 - valid.length) / 10) * 100), isOfflineOutage: false,
    };
    try {
      await sanadDb.diagnostics.add(result);
      if (result.downloadMbps > 0 || valid.length > 0) setToast("تم حفظ نتيجة الفحص على هذا الجهاز.");
      else setToast("لم يصل الفحص إلى خوادم القياس. أُضيفت النتيجة بسجلّ فقد الاتصال.");
    } catch {
      setToast("تعذّر حفظ النتيجة. تحقّق من مساحة التخزين وأعد المحاولة.");
    }
    setIsTesting(false);
  }

  async function saveIncident(data: { issueType: IssueType; title: string; description: string; category: EvidencePhoto["category"]; files: File[] }) {
    if (!activeProfile) return;
    const photos = await Promise.all(data.files.map((file) => watermarkPhoto(file, activeProfile, issueLabels[data.issueType], data.category)));
    const record: IncidentReport = {
      id: makeId(), lineId: activeProfile.id, issueType: data.issueType,
      customTitle: data.issueType === "custom" ? data.title : undefined,
      description: data.description.trim(), photos, createdAt: Date.now(),
    };
    await sanadDb.incidents.add(record);
    setModal(null);
    setView("evidence");
    setToast(photos.length ? `تم حفظ البلاغ ومعالجة ${photos.length} صورة بالتوقيت.` : "تم حفظ البلاغ بالتوقيت.");
  }

  async function saveTicket(data: { ticketNumber: string; channel: SupportTicket["channel"]; agentResponse: string; openedAt: number }) {
    if (!activeProfile) return;
    await sanadDb.tickets.add({
      id: makeId(), lineId: activeProfile.id, ticketNumber: data.ticketNumber.trim(),
      channel: data.channel, agentResponse: data.agentResponse.trim(), status: "open",
      openedAt: data.openedAt, updatedAt: Date.now(),
    });
    setModal(null);
    setView("tickets");
    setToast("تم حفظ رقم الشكوى.");
  }

  async function saveProfile(data: Omit<LineProfile, "id" | "createdAt">) {
    const profile: LineProfile = { ...data, id: makeId(), createdAt: Date.now() };
    await sanadDb.profiles.add(profile);
    setActiveId(profile.id);
    setModal(null);
    setView("home");
    setToast("تم حفظ بيانات الخط.");
  }

  async function setTicketStatus(ticket: SupportTicket, status: TicketStatus) {
    await sanadDb.tickets.update(ticket.id, { status, updatedAt: Date.now() });
    setToast(status === "resolved" ? "تم تحديث حالة الشكوى إلى تم الحل." : "تم تحديث حالة الشكوى.");
  }

  async function downloadBackup() {
    setIsBackingUp(true);
    try {
      const data = await exportSanadBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `sanad-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("تم تنزيل النسخة الاحتياطية.");
    } catch {
      setToast("تعذّر تجهيز النسخة الاحتياطية.");
    } finally { setIsBackingUp(false); }
  }

  async function loadBackup(file?: File) {
    if (!file) return;
    setIsRestoring(true);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!window.confirm("سيؤدي الاسترجاع إلى استبدال السجلات الحالية بمحتويات النسخة. هل تريد المتابعة؟")) return;
      await restoreSanadBackup(parsed);
      setActiveId("");
      setToast("تم استرجاع النسخة الاحتياطية.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "تعذّر استرجاع الملف.");
    } finally { setIsRestoring(false); }
  }

  async function copyComplaint() {
    try {
      await navigator.clipboard.writeText(complaintText);
      setToast("تم نسخ نص الشكوى.");
    } catch {
      setToast("لم يتمكن المتصفح من النسخ. حدّد النص وانسخه يدويًا.");
    }
  }

  const addProfile = () => setModal("profile");
  const setCurrentView = (next: View) => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };

  if (profileQuery === undefined) return <div className="sanad-loading" aria-label="جارٍ تحميل بيانات سند"><LoaderCircle className="animate-spin" size={24} /></div>;
  if (!profiles.length || !activeProfile) return <Onboarding onSubmit={saveProfile} />;

  const navItems: { id: View; label: string; icon: typeof House }[] = [
    { id: "home", label: "الرئيسية", icon: House }, { id: "evidence", label: "السجل", icon: FileImage },
    { id: "tickets", label: "الشكاوى", icon: Ticket }, { id: "export", label: "ملف الشكوى", icon: FileText },
  ];

  return <div className="sanad-app" style={{ "--line-accent": accent } as CSSProperties} dir="rtl">
    <aside className="sanad-rail" aria-label="التنقل الرئيسي">
      <button className="sanad-brand" onClick={() => setCurrentView("home")} aria-label="سند، الرئيسية"><span className="brand-emblem"><ShieldCheck size={24} /></span><span><strong>سند</strong><small>مساعد شكاوى الاتصالات</small></span></button>
      <div className="rail-line"><span className="rail-kicker">الخط النشط</span><ProfileSelect profiles={profiles} active={activeProfile} onChange={setActiveId} onAdd={addProfile} compact /></div>
      <nav className="rail-nav">{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={`rail-link ${view === id ? "is-current" : ""}`} onClick={() => setCurrentView(id)} aria-current={view === id ? "page" : undefined}><Icon size={18} /><span>{label}</span>{id === "tickets" && escalationCount > 0 && <b className="nav-count">{escalationCount}</b>}</button>)}
        <button className={`rail-link ${view === "settings" ? "is-current" : ""}`} onClick={() => setCurrentView("settings")} aria-current={view === "settings" ? "page" : undefined}><Settings2 size={18} /><span>إعدادات الخط</span></button>
      </nav>
      <div className="rail-footer"><span className="privacy-mark"><LockKeyhole size={15} /> بياناتك محفوظة على جهازك</span><span className="rail-version">نسخة محلية · تعمل دون حساب</span></div>
    </aside>

    <div className="sanad-main-shell">
      <header className="sanad-topbar">
        <div className="topbar-title"><span className="mobile-brand"><ShieldCheck size={19} /> سند</span><span className="topbar-current">{navItems.find((item) => item.id === view)?.label ?? "إعدادات الخط"}</span></div>
        <div className="topbar-tools"><span className={`connection-state ${isOnline ? "online" : "offline"}`}><i />{isOnline ? "الجهاز متصل بالشبكة" : "الجهاز غير متصل بالشبكة"}</span><ProfileSelect profiles={profiles} active={activeProfile} onChange={setActiveId} onAdd={addProfile} /><button className="mobile-settings-button" onClick={() => setCurrentView("settings")} aria-label="إعدادات الخط"><Settings2 size={18} /></button></div>
      </header>
      <main id="main-content" className="sanad-content" tabIndex={-1}>
        {view === "home" && <Dashboard profile={activeProfile} isOnline={isOnline} diagnostics={diagnostics} incidents={incidents} tickets={tickets} averageSpeed={averageSpeed} latestTest={latestTest} escalationCount={escalationCount} now={now} onTest={runDiagnostic} testing={isTesting} onIncident={() => setModal("incident")} onTicket={() => setModal("ticket")} onNavigate={setCurrentView} />}
        {view === "evidence" && <EvidencePage profile={activeProfile} diagnostics={diagnostics} incidents={incidents} onIncident={() => setModal("incident")} />}
        {view === "tickets" && <TicketsPage tickets={tickets} now={now} onAdd={() => setModal("ticket")} onStatus={setTicketStatus} />}
        {view === "export" && <ExportPage profile={activeProfile} diagnostics={diagnostics} incidents={incidents} tickets={tickets} averageSpeed={averageSpeed} now={now} text={complaintText} onCopy={copyComplaint} onPrint={() => window.print()} />}
        {view === "settings" && <SettingsPage profiles={profiles} active={activeProfile} onAdd={addProfile} onBackup={downloadBackup} onRestore={loadBackup} backingUp={isBackingUp} restoring={isRestoring} />}
      </main>
    </div>

    <nav className="mobile-nav" aria-label="التنقل الرئيسي">{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? "selected" : ""} onClick={() => setCurrentView(id)} aria-current={view === id ? "page" : undefined}><Icon size={19} /><span>{label}</span></button>)}</nav>
    {toast && <div className="sanad-toast" role="status" aria-live="polite"><Check size={17} /><span>{toast}</span><button onClick={() => setToast("")} aria-label="إغلاق التنبيه"><X size={16} /></button></div>}
    {modal === "profile" && <Modal title="إضافة خط أو اشتراك" onClose={closeModal}><ProfileForm onSave={saveProfile} onCancel={closeModal} /></Modal>}
    {modal === "incident" && <Modal title="تسجيل مشكلة جديدة" onClose={closeModal}><IncidentForm onSave={saveIncident} onCancel={closeModal} /></Modal>}
    {modal === "ticket" && <Modal title="إضافة رقم شكوى" onClose={closeModal}><TicketForm onSave={saveTicket} onCancel={closeModal} /></Modal>}
  </div>;
}

function Dashboard({ profile, isOnline, diagnostics, incidents, tickets, averageSpeed, latestTest, escalationCount, now, onTest, testing, onIncident, onTicket, onNavigate }: {
  profile: LineProfile; isOnline: boolean; diagnostics: DiagnosticLog[]; incidents: IncidentReport[]; tickets: SupportTicket[];
  averageSpeed: number; latestTest?: DiagnosticLog; escalationCount: number; now: number; onTest: () => void; testing: boolean;
  onIncident: () => void; onTicket: () => void; onNavigate: (view: View) => void;
}) {
  const currentStatus = isOnline ? "متصل بالشبكة" : "الجهاز غير متصل بالشبكة";
  const openTickets = tickets.filter((ticket) => ticket.status !== "resolved");
  const recent = [
    ...diagnostics.slice(0, 3).map((entry) => ({ id: entry.id, at: entry.timestamp, icon: Gauge, title: entry.downloadMbps ? `فحص سرعة · ${entry.downloadMbps.toFixed(1)} ميجابت/ث` : entry.packetLossPercent === 100 ? "تعذّر الوصول لخوادم القياس" : "تعذّر قياس سرعة التنزيل", detail: `${entry.pingMs ? `بينج ${entry.pingMs} مللي ثانية` : "بينج غير متاح"} · فقد ${entry.packetLossPercent}%` })),
    ...incidents.slice(0, 3).map((entry) => ({ id: entry.id, at: entry.createdAt, icon: Router, title: entry.customTitle || issueLabels[entry.issueType], detail: `${entry.photos.length} صورة مرفقة` })),
    ...tickets.slice(0, 3).map((entry) => ({ id: entry.id, at: entry.openedAt, icon: Ticket, title: `شكوى رقم ${entry.ticketNumber}`, detail: channelLabels[entry.channel] })),
  ].sort((a, b) => b.at - a.at).slice(0, 5);
  const outageCount = incidents.filter((entry) => entry.issueType === "dead_line" || entry.issueType === "unstable").length + diagnostics.filter((entry) => entry.isOfflineOutage).length;
  const speedPercent = averageSpeed && profile.subscribedSpeedMbps ? Math.min(100, averageSpeed / profile.subscribedSpeedMbps * 100) : 0;
  return <>
    <section className="welcome-row"><div><p className="section-kicker">{new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long" }).format(new Date(now))}</p><h1>سجّل خطك وتابعه بوضوح</h1><p className="welcome-copy">وثّق جودة الخدمة واحتفظ بكل ما تحتاجه عند متابعة الشكوى.</p></div><div className={`live-chip ${isOnline ? "good" : "bad"}`}><span className="live-dot" />{currentStatus}</div></section>

    <section className="hero-board" aria-label="ملخص الخط النشط">
      <div className="hero-main"><div className="hero-label-row"><span className="line-provider" style={{ color: "var(--line-accent)" }}><Radio size={16} /> {profile.provider}</span><span className="line-type">{profile.label}</span></div><h2>{profile.lineNumber}</h2><p className="hero-subline">سرعة الباقة المتعاقد عليها <strong>{profile.subscribedSpeedMbps} ميجابت/ث</strong></p><div className="hero-status"><span className="status-bullet" />{isOnline ? "الجهاز متصل بالشبكة" : "الجهاز غير متصل بالشبكة"}<span className="hero-divider" />آخر فحص: {latestTest ? dateTime(latestTest.timestamp) : "لم يتم بعد"}</div></div>
      <div className="hero-reading"><div className="reading-caption">متوسط السرعة المسجلة</div><div className="reading-value">{averageSpeed ? <><strong>{averageSpeed.toFixed(1)}</strong><small>ميجابت/ث</small></> : <><strong>—</strong><small>بانتظار أول فحص</small></>}</div><div className="reading-track"><span style={{ width: `${speedPercent}%` }} /></div><div className="reading-foot"><span>{averageSpeed ? `${Math.round(speedPercent)}٪ من السرعة المتعاقد عليها` : "أجرِ فحصًا لتسجيل أول قراءة"}</span><span>{profile.subscribedSpeedMbps} Mbps</span></div></div>
    </section>

    <section className="quick-actions" aria-label="إجراءات سريعة">
      <button className="action-card action-test" onClick={onTest} disabled={testing}><span className="action-icon"><Activity size={20} /></span><span className="action-text"><strong>{testing ? "جارٍ فحص الاتصال" : "افحص السرعة والبينج"}</strong><small>{testing ? "يُجرى 10 قياسات اتصال" : "قياس سريع مع حفظ النتيجة"}</small></span><span className="action-end">{testing ? <LoaderCircle className="animate-spin" size={19} /> : <ArrowDownToLine size={18} />}</span></button>
      <button className="action-card" onClick={onIncident}><span className="action-icon amber"><Router size={20} /></span><span className="action-text"><strong>سجّل مشكلة أو فصل</strong><small>أضف وصفًا وصورًا مؤرخة</small></span><span className="action-end"><Plus size={19} /></span></button>
      <button className="action-card" onClick={onTicket}><span className="action-icon blue"><Ticket size={20} /></span><span className="action-text"><strong>أضف رقم شكوى</strong><small>تابع رد الشركة ومدة الانتظار</small></span><span className="action-end"><Plus size={19} /></span></button>
      <button className="action-card" onClick={() => onNavigate("export")}><span className="action-icon violet"><FileCheck2 size={20} /></span><span className="action-text"><strong>جهّز ملف التصعيد</strong><small>نص رسمي وسجل أدلة للطباعة</small></span><span className="action-end"><FileText size={18} /></span></button>
    </section>

    <section className="summary-strip" aria-label="ملخص السجل"><div><span className="summary-icon"><BarChart3 size={17} /></span><span><strong>{diagnostics.length}</strong><small>فحوصات اتصال</small></span></div><div><span className="summary-icon warning"><CircleAlert size={17} /></span><span><strong>{outageCount}</strong><small>انقطاعات موثقة</small></span></div><div><span className="summary-icon purple"><LifeBuoy size={17} /></span><span><strong>{openTickets.length}</strong><small>شكاوى قيد المتابعة</small></span></div><div><span className={`escalation-tag ${escalationCount ? "ready" : ""}`}>{escalationCount ? `${escalationCount} جاهزة للتصعيد` : "لا توجد شكاوى متأخرة"}</span></div></section>

    <div className="dashboard-lower">
      <section className="surface-card timeline-card"><div className="section-heading"><div><h2>آخر ما تم توثيقه</h2><p>فحوصات الاتصال والبلاغات وأرقام الشكاوى</p></div><button className="text-link" onClick={() => onNavigate("evidence")}>عرض السجل <span>←</span></button></div>
        {recent.length ? <ol className="timeline-list">{recent.map(({ id, at, icon: Icon, title, detail }) => <li key={id}><span className="timeline-mark"><Icon size={16} /></span><div className="timeline-copy"><strong>{title}</strong><small>{detail}</small></div><time>{dateTime(at)}</time></li>)}</ol> : <div className="empty-note"><span className="empty-glyph"><Signal size={20} /></span><div><strong>سجلك جاهز لأول قراءة</strong><p>ابدأ بفحص السرعة أو وثّق مشكلة واجهتك. ستظهر الأحداث هنا مرتبة بالتوقيت.</p></div></div>}
      </section>
      <section className="surface-card ticket-card"><div className="section-heading"><div><h2>متابعة شكاوى الشركة</h2><p>تنبيه بعد مرور 48 ساعة أو إغلاق دون حل</p></div><button className="small-icon-button" onClick={() => onNavigate("tickets")} aria-label="عرض الشكاوى"><ChevronDown size={18} /></button></div>
        {openTickets.length ? <div className="ticket-mini-list">{openTickets.slice(0, 3).map((ticket) => <div className="ticket-mini" key={ticket.id}><span className="ticket-number">{ticket.ticketNumber}</span><span className="ticket-age"><Clock3 size={14} /> منذ {elapsedLabel(ticket.openedAt, now)}</span><span className={`mini-status ${hoursSince(ticket.openedAt, now) >= 48 || ticket.status === "closed_unresolved" ? "late" : "waiting"}`}>{ticket.status === "closed_unresolved" ? "أغلقت دون حل" : hoursSince(ticket.openedAt, now) >= 48 ? "جاهز للتصعيد" : "قيد المتابعة"}</span></div>)}</div> : <div className="empty-note compact"><span className="empty-glyph"><Ticket size={18} /></span><div><strong>لم تضف أرقام شكاوى بعد</strong><p>احتفظ برقم كل تواصل مع الشركة وتاريخه.</p><button className="text-link inline-link" onClick={onTicket}>إضافة رقم شكوى <span>←</span></button></div></div>}
      </section>
    </div>
  </>;
}

function EvidencePage({ profile, diagnostics, incidents, onIncident }: { profile: LineProfile; diagnostics: DiagnosticLog[]; incidents: IncidentReport[]; onIncident: () => void }) {
  const events = [...diagnostics.map((item) => ({ kind: "test" as const, at: item.timestamp, item })), ...incidents.map((item) => ({ kind: "incident" as const, at: item.createdAt, item }))].sort((a, b) => b.at - a.at);
  return <PageIntro kicker="سجل الخط" title="الأدلة والقياسات" description={`كل ما تم توثيقه لخط ${profile.lineNumber}، بترتيب زمني واضح.`} action={<button className="primary-button" onClick={onIncident}><Plus size={17} /> تسجيل مشكلة</button>}>
    <div className="evidence-overview"><div><Gauge size={18} /><span><strong>{diagnostics.length}</strong><small>قياس اتصال</small></span></div><div><Router size={18} /><span><strong>{incidents.length}</strong><small>بلاغ موثق</small></span></div><div><ImagePlus size={18} /><span><strong>{incidents.reduce((sum, item) => sum + item.photos.length, 0)}</strong><small>صورة مؤرخة</small></span></div></div>
    {events.length ? <div className="evidence-feed">{events.map((event) => event.kind === "test" ? <article className="evidence-entry" key={event.item.id}><span className="entry-icon"><Activity size={17} /></span><div className="entry-content"><div className="entry-title"><strong>فحص اتصال</strong><time>{dateTime(event.at)}</time></div><div className="diagnostic-values"><span><small>تنزيل</small><b>{event.item.downloadMbps.toFixed(1)} <i>Mbps</i></b></span><span><small>بينج</small><b>{event.item.pingMs} <i>ms</i></b></span><span><small>تذبذب</small><b>{event.item.jitterMs} <i>ms</i></b></span><span><small>فقد الحزم</small><b>{event.item.packetLossPercent}٪</b></span></div></div></article> : <article className="evidence-entry incident-entry" key={event.item.id}><span className="entry-icon amber"><Router size={17} /></span><div className="entry-content"><div className="entry-title"><strong>{event.item.customTitle || issueLabels[event.item.issueType]}</strong><time>{dateTime(event.at)}</time></div>{event.item.description && <p className="entry-description">{event.item.description}</p>}{event.item.photos.length > 0 && <div className="photo-strip">{event.item.photos.map((photo) => <figure key={photo.id}><img src={photo.watermarkedDataUrl} alt={`${photo.caption} — ${dateTime(photo.capturedAt)}`} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}</div>}</div></article>)}</div> : <div className="empty-panel"><span className="empty-glyph large"><FileImage size={24} /></span><h2>لا توجد أدلة في السجل بعد</h2><p>سجّل أول فحص سرعة أو أضف بلاغًا بصورة مؤرخة لحفظ ما يحدث على الخط.</p><button className="primary-button" onClick={onIncident}><Plus size={17} /> ابدأ بتسجيل مشكلة</button></div>}
  </PageIntro>;
}

function TicketsPage({ tickets, now, onAdd, onStatus }: { tickets: SupportTicket[]; now: number; onAdd: () => void; onStatus: (ticket: SupportTicket, status: TicketStatus) => void }) {
  const ordered = [...tickets].sort((a, b) => b.openedAt - a.openedAt);
  return <PageIntro kicker="متابعة مقدم الخدمة" title="أرقام الشكاوى" description="سجّل كل تواصل مع الشركة لمتابعة مدة الاستجابة والتصعيد عند الحاجة." action={<button className="primary-button" onClick={onAdd}><Plus size={17} /> إضافة شكوى</button>}>
    {ordered.length ? <div className="tickets-list">{ordered.map((ticket) => {
      const late = ticket.status === "closed_unresolved" || (ticket.status === "open" && hoursSince(ticket.openedAt, now) >= 48);
      return <article className={`ticket-row ${late ? "is-late" : ""}`} key={ticket.id}><div className="ticket-row-head"><span className="ticket-symbol"><Ticket size={18} /></span><div className="ticket-row-main"><div className="ticket-row-title"><strong>شكوى رقم {ticket.ticketNumber}</strong><span className={`ticket-status ${ticket.status === "resolved" ? "resolved" : late ? "late" : "open"}`}>{ticket.status === "resolved" ? "تم الحل" : late ? "جاهز للتصعيد" : "قيد المتابعة"}</span></div><p>{channelLabels[ticket.channel]} · فُتحت {dateTime(ticket.openedAt)}</p></div><span className="elapsed-time"><Clock3 size={15} /> {elapsedLabel(ticket.openedAt, now)}</span></div>
        {ticket.agentResponse && <div className="agent-note"><span>رد الشركة</span><p>{ticket.agentResponse}</p></div>}
      <div className="ticket-row-footer"><span className="ticket-tip">{ticket.status === "resolved" ? `آخر تحديث ${dateTime(ticket.updatedAt)}` : ticket.status === "closed_unresolved" ? "أُغلقت الشكوى قبل معالجة المشكلة. يمكنك التصعيد إلى الجهاز القومي لتنظيم الاتصالات على 155." : late ? "تجاوزت الشكوى 48 ساعة؛ يمكنك التصعيد إلى الجهاز القومي لتنظيم الاتصالات على 155." : `تبدأ إشارة التصعيد بعد ${Math.max(0, Math.ceil(48 - hoursSince(ticket.openedAt, now)))} ساعة تقريبًا.`}</span>{ticket.status !== "resolved" && <div className="ticket-row-actions">{ticket.status === "open" && <button className="outline-button" onClick={() => onStatus(ticket, "closed_unresolved")}>أُغلقت دون حل</button>}<button className="resolve-button" onClick={() => onStatus(ticket, "resolved")}><Check size={15} /> تم الحل</button></div>}</div>
      </article>;
    })}</div> : <div className="empty-panel"><span className="empty-glyph large"><LifeBuoy size={24} /></span><h2>لا توجد شكاوى مسجلة</h2><p>أضف رقم الشكوى الذي حصلت عليه من مقدم الخدمة ليبدأ سند متابعة الوقت.</p><button className="primary-button" onClick={onAdd}><Plus size={17} /> إضافة رقم شكوى</button></div>}
  </PageIntro>;
}

function ExportPage({ profile, diagnostics, incidents, tickets, averageSpeed, now, text, onCopy, onPrint }: {
  profile: LineProfile; diagnostics: DiagnosticLog[]; incidents: IncidentReport[]; tickets: SupportTicket[]; averageSpeed: number; now: number; text: string; onCopy: () => void; onPrint: () => void;
}) {
  const open = tickets.filter((item) => item.status !== "resolved");
  const outageCount = incidents.filter((item) => item.issueType === "dead_line" || item.issueType === "unstable").length + diagnostics.filter((item) => item.isOfflineOutage).length;
  const photos = incidents.flatMap((item) => item.photos);
  return <PageIntro kicker="التجهيز والتصعيد" title="ملف الشكوى" description="راجع ملخص السجل، ثم انسخ صياغة الشكوى أو اطبع محضر الأدلة بصيغة PDF." action={<button className="primary-button" onClick={onPrint}><ArrowDownToLine size={17} /> طباعة أو حفظ PDF</button>}>
    <div className="export-summary"><div><span>السرعة المتعاقد عليها</span><strong>{profile.subscribedSpeedMbps} <i>Mbps</i></strong></div><div><span>متوسط السرعة المقاسة</span><strong>{averageSpeed ? `${averageSpeed.toFixed(1)} Mbps` : "لا توجد قياسات"}</strong></div><div><span>الانقطاعات الموثقة</span><strong>{outageCount}</strong></div><div><span>شكاوى مفتوحة</span><strong>{open.length}</strong></div></div>
    <section className="surface-card complaint-card"><div className="section-heading"><div><h2>صياغة شكوى رسمية</h2><p>نص عربي جاهز للنسخ إلى تطبيق My NTRA أو قناة الدعم المناسبة.</p></div><button className="outline-button copy-button" onClick={onCopy}><Clipboard size={16} /> نسخ النص</button></div><textarea className="complaint-text" readOnly value={text} aria-label="نص الشكوى الرسمية" /></section>
    <section className="surface-card export-details"><div className="section-heading"><div><h2>محتويات ملف الإثبات</h2><p>يُجهّز من البيانات المحفوظة محليًا على هذا الجهاز.</p></div><FileCheck2 size={20} className="export-heading-icon" /></div><div className="export-inclusions"><span><Check size={15} /> بيانات الخط ومقدم الخدمة</span><span><Check size={15} /> متوسط السرعة والانقطاعات</span><span><Check size={15} /> سجل أرقام الشكاوى ومدتها</span><span><Check size={15} /> نتائج الفحص بالتوقيت</span><span><Check size={15} /> {photos.length} صورة مؤرخة</span></div><p className="print-hint">سيُفتح مربع الطباعة في المتصفح؛ اختر «حفظ كملف PDF» لتنزيل الملف.</p><div className="ntra-callout"><span><LifeBuoy size={18} /></span><div><strong>التصعيد إلى الجهاز القومي لتنظيم الاتصالات</strong><small>إذا لم تُحل المشكلة بعد التواصل مع مقدم الخدمة، اتصل على الرقم المختصر 155.</small></div><a href="tel:155" aria-label="اتصل بالجهاز القومي لتنظيم الاتصالات على 155">اتصل 155</a></div></section>
    <section id="print-report" className="print-report" dir="rtl"><header className="print-header"><div><span className="print-brand"><ShieldCheck size={22} /> سند</span><h1>ملف إثبات وتوثيق شكوى خدمات إنترنت</h1><p>تم إعداد هذا الملف من سجلات المستخدم المحفوظة على جهازه.</p></div><time>{now ? dateTime(now) : "—"}</time></header><div className="print-profile"><div><small>مقدم الخدمة</small><strong>{profile.provider}</strong></div><div><small>رقم الخط أو الخدمة</small><strong>{profile.lineNumber}</strong></div><div><small>السرعة المتعاقد عليها</small><strong>{profile.subscribedSpeedMbps} ميجابت/ث</strong></div><div><small>صاحب الحساب</small><strong>{profile.ownerName || "غير محدد"}</strong></div></div><h2>ملخص الحالة</h2><p className="print-summary">متوسط السرعة المقاسة: <b>{averageSpeed ? `${averageSpeed.toFixed(1)} ميجابت/ث` : "لا توجد قياسات مسجلة"}</b> · إجمالي الانقطاعات الموثقة: <b>{outageCount}</b> · الشكاوى قيد المتابعة: <b>{open.length}</b></p>
      <h2>سجل الشكاوى</h2>{tickets.length ? <table><thead><tr><th>رقم الشكوى</th><th>القناة</th><th>تاريخ الفتح</th><th>الحالة</th></tr></thead><tbody>{[...tickets].sort((a, b) => a.openedAt - b.openedAt).map((ticket) => <tr key={ticket.id}><td>{ticket.ticketNumber}</td><td>{channelLabels[ticket.channel]}</td><td>{dateTime(ticket.openedAt)}</td><td>{ticket.status === "resolved" ? "تم الحل" : ticket.status === "closed_unresolved" ? "أُغلقت دون حل" : `مفتوحة · ${elapsedLabel(ticket.openedAt, now)}`}</td></tr>)}</tbody></table> : <p className="print-empty">لم تُسجل أرقام شكاوى.</p>}
      <h2>سجل فحوصات الاتصال</h2>{diagnostics.length ? <table><thead><tr><th>التاريخ والوقت</th><th>تنزيل Mbps</th><th>بينج ms</th><th>تذبذب ms</th><th>فقد الحزم</th></tr></thead><tbody>{[...diagnostics].sort((a, b) => a.timestamp - b.timestamp).map((item) => <tr key={item.id}><td>{dateTime(item.timestamp)}</td><td>{item.downloadMbps.toFixed(1)}</td><td>{item.pingMs}</td><td>{item.jitterMs}</td><td>{item.packetLossPercent}٪</td></tr>)}</tbody></table> : <p className="print-empty">لم تُسجل نتائج فحص.</p>}
      <h2>البلاغات والصور المرفقة</h2>{incidents.length ? [...incidents].sort((a, b) => a.createdAt - b.createdAt).map((incident) => <article className="print-incident" key={incident.id}><strong>{incident.customTitle || issueLabels[incident.issueType]}</strong><time>{dateTime(incident.createdAt)}</time>{incident.description && <p>{incident.description}</p>}{incident.photos.length > 0 && <div className="print-photos">{incident.photos.map((photo) => <figure key={photo.id}><img src={photo.watermarkedDataUrl} alt={photo.caption} /><figcaption>{photo.caption} · {dateTime(photo.capturedAt)}</figcaption></figure>)}</div>}</article>) : <p className="print-empty">لم تُسجل بلاغات أو صور.</p>}
      <footer className="print-footer">صيغ هذا الملف محليًا على جهاز المستخدم للمساعدة في تنظيم الأدلة المقدمة للجهات المختصة. لا تُرسل سجلات الخط والصور إلى أي خادم.</footer>
    </section>
  </PageIntro>;
}

function SettingsPage({ profiles, active, onAdd, onBackup, onRestore, backingUp, restoring }: {
  profiles: LineProfile[]; active: LineProfile; onAdd: () => void; onBackup: () => void; onRestore: (file?: File) => void; backingUp: boolean; restoring: boolean;
}) {
  return <PageIntro kicker="الخصوصية والبيانات" title="إعدادات الخط" description="أدر الخطوط المسجلة وانقل بياناتك وقتما تحتاج. كل السجلات تبقى في متصفح هذا الجهاز." action={<button className="primary-button" onClick={onAdd}><Plus size={17} /> إضافة خط</button>}>
    <section className="settings-section"><div className="settings-section-title"><div><h2>الخطوط المسجلة</h2><p>اضغط على اسم الخط في الشريط العلوي للتبديل بين سجلاتها.</p></div></div><div className="profile-cards">{profiles.map((profile) => <article className={`profile-card ${profile.id === active.id ? "active-profile" : ""}`} key={profile.id}><span className="profile-provider-dot" style={{ backgroundColor: providerColors[profile.provider] }} /><div className="profile-card-copy"><strong>{profile.label}</strong><small>{profile.provider} · {profile.lineNumber}</small></div><span className="profile-speed">{profile.subscribedSpeedMbps} Mbps</span>{profile.id === active.id && <span className="active-badge"><Check size={13} /> نشط</span>}</article>)}</div></section>
    <section className="settings-section"><div className="settings-section-title"><div><h2>نسخة احتياطية</h2><p>يشمل الملف بيانات الخطوط والقياسات والبلاغات والصور المؤرخة.</p></div><span className="settings-icon"><LockKeyhole size={19} /></span></div><div className="backup-actions"><button className="outline-button" onClick={onBackup} disabled={backingUp}>{backingUp ? <LoaderCircle className="animate-spin" size={16} /> : <ArrowDownToLine size={16} />}{backingUp ? "جارٍ تجهيز النسخة" : "تنزيل نسخة احتياطية"}</button><label className={`outline-button upload-backup ${restoring ? "disabled" : ""}`}><ArrowUpFromLine size={16} />{restoring ? "جارٍ الاسترجاع" : "استرجاع نسخة"}<input type="file" accept="application/json,.json" disabled={restoring} onChange={(event) => { void onRestore(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div><p className="backup-warning">سيحل محتوى النسخة المسترجعة محل السجلات الحالية، لذلك احتفظ بنسخة قبل الاسترجاع.</p></section>
    <section className="privacy-panel"><ShieldCheck size={20} /><div><strong>سجلاتك خاصة بك</strong><p>لا يملك سند حسابًا أو خادمًا. الفحوصات تتصل بخوادم قياس عامة فقط؛ أما أرقام الخط والصور والشكاوى فتظل في التخزين المحلي للمتصفح.</p></div></section>
  </PageIntro>;
}

function PageIntro({ kicker, title, description, action, children }: { kicker: string; title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return <><section className="page-intro"><div><p className="section-kicker">{kicker}</p><h1>{title}</h1><p className="page-description">{description}</p></div>{action}</section>{children}</>;
}

function ProfileSelect({ profiles, active, onChange, onAdd, compact = false }: { profiles: LineProfile[]; active?: LineProfile; onChange: (id: string) => void; onAdd: () => void; compact?: boolean }) {
  return <div className={`profile-select-wrap ${compact ? "compact" : ""}`}><label className="profile-select-label"><span className="profile-select-dot" style={{ backgroundColor: active ? providerColors[active.provider] : "#79dbb2" }} /><select value={active?.id ?? ""} onChange={(event) => event.target.value === "__add" ? onAdd() : onChange(event.target.value)} aria-label="اختر الخط النشط">{profiles.map((profile) => <option value={profile.id} key={profile.id}>{profile.label} · {profile.provider}</option>)}<option value="__add">＋ إضافة خط جديد</option></select><ChevronDown size={15} /></label></div>;
}

function Onboarding({ onSubmit }: { onSubmit: (data: Omit<LineProfile, "id" | "createdAt">) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = new FormData(event.currentTarget);
    await onSubmit({ label: String(form.get("label") || "خط الإنترنت"), provider: form.get("provider") as ProviderType, lineNumber: String(form.get("lineNumber")), subscribedSpeedMbps: Number(form.get("speed")), ownerName: String(form.get("owner") || "").trim() || undefined });
    setBusy(false);
  }
  return <main className="onboarding" dir="rtl"><div className="onboard-side"><span className="onboard-mark"><ShieldCheck size={34} /></span><span className="onboard-brand">سند</span><h1>خلي حقك<br />موثّق.</h1><p>مساعدك في توثيق مشاكل الإنترنت ومتابعة الشكاوى، خطوة بخطوة.</p><ul><li><Check size={17} /> سجّل انقطاعات الخدمة ووقتها</li><li><Check size={17} /> احتفظ بصور مؤرخة ونتائج قياس</li><li><Check size={17} /> جهّز شكوى رسمية وأدلتها</li></ul><span className="onboard-privacy"><LockKeyhole size={14} /> بياناتك تظل على جهازك</span></div><div className="onboard-form-side"><form className="onboard-form" onSubmit={submit}><p className="section-kicker">ابدأ في أقل من دقيقة</p><h2>سجّل بيانات خطك</h2><p className="form-intro">سنستخدمها لإضافة التفاصيل إلى سجلّك ونص الشكوى.</p><ProfileFields /><button className="primary-button submit-button" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={17} /> : <ShieldCheck size={17} />}{busy ? "جارٍ الحفظ" : "إنشاء سجل الخط"}</button><p className="onboard-footnote">لن نطلب كلمة مرور أو بيانات دخول لمقدم الخدمة.</p></form></div></main>;
}

function ProfileFields() {
  return <div className="form-grid"><label className="form-field full"><span>اسم الخط <b>*</b></span><input name="label" required placeholder="مثال: نت البيت" defaultValue="نت البيت" maxLength={40} /></label><label className="form-field"><span>مقدم الخدمة <b>*</b></span><select name="provider" defaultValue="WE">{providers.map((provider) => <option value={provider} key={provider}>{provider}</option>)}</select></label><label className="form-field"><span>رقم الخط أو الخدمة <b>*</b></span><input name="lineNumber" required placeholder="مثال: 023 XXXXXXX" dir="ltr" autoComplete="tel" /></label><label className="form-field"><span>سرعة الباقة (Mbps) <b>*</b></span><select name="speed" defaultValue="70">{[30, 70, 100, 200].map((speed) => <option value={speed} key={speed}>{speed} ميجابت/ث</option>)}</select></label><label className="form-field"><span>اسم صاحب الحساب <small>اختياري</small></span><input name="owner" placeholder="الاسم كما يظهر في العقد" maxLength={70} /></label></div>;
}

function ProfileForm({ onSave, onCancel }: { onSave: (data: Omit<LineProfile, "id" | "createdAt">) => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = new FormData(event.currentTarget);
    await onSave({ label: String(form.get("label") || "خط إنترنت"), provider: form.get("provider") as ProviderType, lineNumber: String(form.get("lineNumber")), subscribedSpeedMbps: Number(form.get("speed")), ownerName: String(form.get("owner") || "").trim() || undefined });
    setBusy(false);
  }
  return <form onSubmit={submit}><ProfileFields /><div className="modal-actions"><button className="outline-button" type="button" onClick={onCancel}>إلغاء</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={16} /> : <Check size={16} />} حفظ بيانات الخط</button></div></form>;
}

function IncidentForm({ onSave, onCancel }: { onSave: (data: { issueType: IssueType; title: string; description: string; category: EvidencePhoto["category"]; files: File[] }) => Promise<void>; onCancel: () => void }) {
  const [issueType, setIssueType] = useState<IssueType>("unstable");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(""); setBusy(true);
    try { await onSave({ issueType, title: String(form.get("title") || "").trim(), description: String(form.get("description") || ""), category: form.get("category") as EvidencePhoto["category"], files }); }
    catch { setError("تعذّرت معالجة الصور. جرّب صورة أخرى بصيغة JPG أو PNG."); setBusy(false); }
  }
  return <form onSubmit={submit}><div className="form-grid"><label className="form-field full"><span>نوع المشكلة <b>*</b></span><select value={issueType} onChange={(event) => setIssueType(event.target.value as IssueType)}>{Object.entries(issueLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>{issueType === "custom" && <label className="form-field full"><span>عنوان المشكلة <b>*</b></span><input name="title" required placeholder="اكتب عنوانًا مختصرًا" /></label>}<label className="form-field full"><span>ماذا حدث؟</span><textarea name="description" rows={3} placeholder="اكتب وقت بداية المشكلة وما لاحظته على الخدمة…" maxLength={1200} /></label><label className="form-field"><span>نوع الدليل</span><select name="category" defaultValue="router_leds"><option value="router_leds">لمبات الراوتر</option><option value="line_stats">إحصاءات الخط</option><option value="quota">استهلاك الباقة</option><option value="other">أخرى</option></select></label><label className="form-field"><span>صورة من جهازك</span><span className="file-picker"><ImagePlus size={17} />{files.length ? `${files.length} صورة محددة` : "اختيار أو التقاط صورة"}<input type="file" accept="image/*" capture="environment" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /></span></label><p className="field-hint full">تُضغط الصور ويُضاف إليها تاريخ الالتقاط واسم الخط قبل حفظها على هذا الجهاز.</p></div>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button className="outline-button" type="button" onClick={onCancel}>إلغاء</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={16} /> : <Check size={16} />}{busy ? "جارٍ حفظ البلاغ" : "حفظ البلاغ"}</button></div></form>;
}

function TicketForm({ onSave, onCancel }: { onSave: (data: { ticketNumber: string; channel: SupportTicket["channel"]; agentResponse: string; openedAt: number }) => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = new FormData(event.currentTarget);
    const openedInput = String(form.get("openedAt") || "");
    await onSave({ ticketNumber: String(form.get("ticketNumber")), channel: form.get("channel") as SupportTicket["channel"], agentResponse: String(form.get("agentResponse") || ""), openedAt: openedInput ? new Date(openedInput).getTime() : Date.now() });
    setBusy(false);
  }
  return <form onSubmit={submit}><div className="form-grid"><label className="form-field"><span>رقم الشكوى <b>*</b></span><input name="ticketNumber" required placeholder="أدخل الرقم كما استلمته" dir="ltr" /></label><label className="form-field"><span>طريقة التواصل <b>*</b></span><select name="channel" defaultValue="call"><option value="call">مكالمة هاتفية</option><option value="chat">محادثة إلكترونية</option><option value="branch">زيارة فرع</option></select></label><label className="form-field"><span>تاريخ فتح الشكوى</span><input type="datetime-local" name="openedAt" /></label><label className="form-field full"><span>ماذا قال الموظف؟ <small>اختياري</small></span><textarea name="agentResponse" rows={3} placeholder="الرد أو الإجراء الذي طلبه الموظف" maxLength={600} /></label></div><p className="field-hint">يظهر تنبيه التصعيد بعد مرور 48 ساعة، أو فور تسجيل إغلاق الشكوى دون حل.</p><div className="modal-actions"><button className="outline-button" type="button" onClick={onCancel}>إلغاء</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={16} /> : <Check size={16} />}{busy ? "جارٍ الحفظ" : "حفظ رقم الشكوى"}</button></div></form>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>("input:not([type=file]), select, textarea, button")?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", handle);
    return () => { window.removeEventListener("keydown", handle); previousFocus?.focus(); };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={dialogRef} className="sanad-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header className="modal-header"><div><p className="section-kicker">سجلّك المحلي</p><h2 id="modal-title">{title}</h2></div><button className="small-icon-button" onClick={onClose} aria-label="إغلاق النافذة"><X size={18} /></button></header>{children}</section></div>;
}

function buildComplaint(profile: LineProfile | undefined, averageSpeed: number, diagnostics: DiagnosticLog[], incidents: IncidentReport[], tickets: SupportTicket[], now: number) {
  if (!profile) return "";
  const drops = incidents.filter((item) => item.issueType === "unstable" || item.issueType === "dead_line").length;
  const ticketList = tickets.length ? tickets.map((ticket) => `${ticket.ticketNumber} (${shortDate(ticket.openedAt)})`).join("، ") : "لا توجد أرقام شكاوى مسجلة حتى الآن";
  const speedLine = averageSpeed ? `وقد بلغ متوسط السرعة المسجل ${averageSpeed.toFixed(1)} ميجابت/ث من أصل ${profile.subscribedSpeedMbps} ميجابت/ث، أي نحو ${Math.round(averageSpeed / profile.subscribedSpeedMbps * 100)}٪ من السرعة المتعاقد عليها.` : `ولم يتوفر متوسط سرعة مقاس بعد؛ تم تسجيل ${diagnostics.length} فحص اتصال.`;
  const ticketDurations = tickets.filter((item) => item.status !== "resolved").map((item) => `الشكوى ${item.ticketNumber} مفتوحة منذ ${elapsedLabel(item.openedAt, now)}`);
  const complaintDate = now ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "long" }).format(new Date(now)) : "—";
  return `السادة/ الجهاز القومي لتنظيم الاتصالات،\nتحية طيبة وبعد،\n\nأتقدم لسيادتكم بشكوى بخصوص خدمة الإنترنت المقدمة من شركة ${profile.provider} للخط رقم ${profile.lineNumber}${profile.ownerName ? ` باسم ${profile.ownerName}` : ""}.\n\nالسرعة المتعاقد عليها هي ${profile.subscribedSpeedMbps} ميجابت/ث. ${speedLine} وقد وثّقت ${drops} بلاغات عن انقطاع أو تقطيع الخدمة، بالإضافة إلى ${diagnostics.length} فحوصات اتصال مسجلة بالتاريخ والوقت.\n\nتواصلت مع مقدم الخدمة بالأرقام التالية: ${ticketList}.${ticketDurations.length ? ` وما زالت دون حل: ${ticketDurations.join("؛ ")}.` : ""}\n\nأرجو التكرم بفحص جودة الخدمة ومراجعة سجلات الشركة، واتخاذ اللازم لمعالجة المشكلة وإفادتي بالنتيجة. أرفق لسيادتكم سجل القياسات والبلاغات والصور المؤرخة المتاحة.\n\nوتفضلوا بقبول فائق الاحترام.\n\nمقدم الشكوى: ${profile.ownerName || "................................"}\nرقم التواصل: ${profile.lineNumber}\nالتاريخ: ${complaintDate}`;
}

async function watermarkPhoto(file: File, profile: LineProfile, issue: string, category: EvidencePhoto["category"]): Promise<EvidencePhoto> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1200 / image.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const capturedAt = Date.now();
    const bandHeight = Math.max(58, Math.round(canvas.width * 0.062));
    context.fillStyle = "rgba(8, 16, 23, .76)";
    context.fillRect(0, canvas.height - bandHeight, canvas.width, bandHeight);
    context.fillStyle = "#f4f8fa";
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.direction = "rtl";
    context.font = `600 ${Math.max(14, Math.round(canvas.width * 0.022))}px Tahoma, Arial, sans-serif`;
    context.fillText(`${profile.provider} · ${profile.lineNumber} · ${issue}`, canvas.width - 18, canvas.height - bandHeight * 0.66, canvas.width - 34);
    context.fillStyle = "rgba(244,248,250,.78)";
    context.font = `${Math.max(12, Math.round(canvas.width * 0.017))}px Tahoma, Arial, sans-serif`;
    context.fillText(dateTime(capturedAt), canvas.width - 18, canvas.height - bandHeight * 0.26, canvas.width - 34);
    return { id: makeId(), caption: photoCategoryLabels[category], category, watermarkedDataUrl: canvas.toDataURL("image/jpeg", 0.75), capturedAt };
  } finally { URL.revokeObjectURL(url); }
}
