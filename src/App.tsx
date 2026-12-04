import { useCallback, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Clipboard,
  Clock3,
  FileImage,
  FileText,
  Gauge,
  Home,
  LoaderCircle,
  LockKeyhole,
  Plus,
  Printer,
  Settings2,
  ShieldCheck,
  Ticket,
  Trash2,
  WifiOff,
} from "lucide-react";
import {
  deleteLineAndRecords,
  exportSanadBackup,
  restoreSanadBackup,
  sanadDb,
  type DiagnosticLog,
  type IncidentReport,
  type IssueType,
  type LineProfile,
  type PhotoCategory,
  type SupportTicket,
  type TicketChannel,
  type TicketStatus,
} from "./db/sanad";
import {
  CHANNEL_LABELS,
  ISSUE_LABELS,
  PROVIDER_META,
  TICKET_STATUS_LABELS,
  createId,
  formatDateTime,
} from "./lib/constants";
import {
  buildComplaintText,
  computeAverageSpeed,
  elapsedLabel,
  isTicketEscalatable,
} from "./lib/complaint";
import { runConnectionDiagnostic } from "./lib/diagnostics";
import { watermarkPhoto } from "./lib/watermark";
import {
  IncidentModalForm,
  Modal,
  ProfileModalForm,
  TicketModalForm,
} from "./components/Modals";
import { Onboarding } from "./components/Onboarding";
import { PrintReport } from "./components/PrintReport";
import { ProviderLogo } from "./components/ProviderLogo";

type View = "home" | "evidence" | "tickets" | "export" | "settings";
const EMPTY_DIAGNOSTICS: DiagnosticLog[] = [];
const EMPTY_INCIDENTS: IncidentReport[] = [];
const EMPTY_TICKETS: SupportTicket[] = [];

function initialViewFromPath(): View {
  if (typeof window === "undefined") return "home";
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path === "/export") return "export";
  if (path === "/tickets") return "tickets";
  if (path === "/evidence") return "evidence";
  if (path === "/settings") return "settings";
  return "home";
}

function readStoredLineId(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem("sanad-active-line") ?? "";
  } catch {
    return "";
  }
}

function writeStoredLineId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("sanad-active-line", id);
  } catch {
    // Ignore storage access restrictions
  }
}

export function App() {
  const profileQuery = useLiveQuery(
    () =>
      sanadDb.profiles
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))),
    []
  );
  const profiles = profileQuery ?? [];

  const [activeId, setActiveId] = useState<string>(readStoredLineId);
  const [view, setView] = useState<View>(initialViewFromPath);
  const [modal, setModal] = useState<"profile" | "incident" | "ticket" | null>(null);
  const [toast, setToast] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isTesting, setIsTesting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const navigateTo = useCallback((nextView: View) => {
    setView(nextView);
    const nextPath = nextView === "home" ? "/" : `/${nextView}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ sanadView: nextView }, "", nextPath);
    }
  }, []);

  const activeProfile = profiles.find((p) => p.id === activeId) ?? profiles[0];
  const lineId = activeProfile?.id;

  const diagnostics =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.diagnostics
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.timestamp - a.timestamp))
          : EMPTY_DIAGNOSTICS,
      [lineId]
    ) ?? EMPTY_DIAGNOSTICS;

  const incidents =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.incidents
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt))
          : EMPTY_INCIDENTS,
      [lineId]
    ) ?? EMPTY_INCIDENTS;

  const tickets =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.tickets
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.openedAt - a.openedAt))
          : EMPTY_TICKETS,
      [lineId]
    ) ?? EMPTY_TICKETS;

  useEffect(() => {
    const onOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOnline);
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOnline);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const onPopState = () => setView(initialViewFromPath());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (activeProfile) {
      writeStoredLineId(activeProfile.id);
    }
  }, [activeProfile]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const closeModal = useCallback(() => setModal(null), []);

  const averageSpeed = useMemo(() => computeAverageSpeed(diagnostics), [diagnostics]);
  const latestSpeedTest = diagnostics.find((d) => d.downloadMbps > 0);
  const escalationCount = tickets.filter((t) => isTicketEscalatable(t, now)).length;
  const openTicketsCount = tickets.filter((t) => t.status !== "resolved").length;
  const accent = activeProfile ? PROVIDER_META[activeProfile.provider].accent : "#71d9b2";

  const complaintText = useMemo(
    () =>
      buildComplaintText({
        profile: activeProfile,
        diagnostics,
        incidents,
        tickets,
        now,
      }),
    [activeProfile, diagnostics, incidents, tickets, now]
  );

  const timeline = useMemo(() => {
    const items = [
      ...diagnostics.map((d) => ({ kind: "diagnostic" as const, timestamp: d.timestamp, item: d })),
      ...incidents.map((i) => ({ kind: "incident" as const, timestamp: i.createdAt, item: i })),
      ...tickets.map((t) => ({ kind: "ticket" as const, timestamp: t.openedAt, item: t })),
    ];
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [diagnostics, incidents, tickets]);

  async function handleSaveProfile(data: Omit<LineProfile, "id" | "createdAt">) {
    const profile: LineProfile = { ...data, id: createId(), createdAt: Date.now() };
    await sanadDb.profiles.add(profile);
    setActiveId(profile.id);
    setModal(null);
    navigateTo("home");
    setToast("تم حفظ بيانات الخط على هذا الجهاز.");
  }

  async function handleRunTest() {
    if (!activeProfile || isTesting) return;
    setIsTesting(true);
    try {
      const result = await runConnectionDiagnostic(activeProfile.id);
      await sanadDb.diagnostics.add(result);
      setToast(
        result.isOfflineOutage
          ? "تعذر الوصول للإنترنت — تم تسجيل حالة انقطاع مؤرخة."
          : `السرعة ${result.downloadMbps} Mbps · البينج ${result.pingMs}ms`
      );
    } catch {
      setToast("حدث خطأ أثناء حفظ الفحص.");
    } finally {
      setIsTesting(false);
    }
  }

  async function handleLogInstantOutage() {
    if (!activeProfile) return;
    await sanadDb.diagnostics.add({
      id: createId(),
      lineId: activeProfile.id,
      timestamp: Date.now(),
      downloadMbps: 0,
      pingMs: 0,
      jitterMs: 0,
      packetLossPercent: 100,
      isOfflineOutage: true,
      note: "تسجيل انقطاع كامل يدوي",
    });
    setToast("تم توثيق انقطاع كامل بالوقت والتاريخ.");
  }

  async function handleSaveIncident(data: {
    issueType: IssueType;
    title: string;
    description: string;
    category: PhotoCategory;
    files: File[];
  }) {
    if (!activeProfile) return;
    const issueLabel =
      data.issueType === "custom" ? data.title || "مشكلة مخصصة" : ISSUE_LABELS[data.issueType];
    const photos = await Promise.all(
      data.files.map((file) => watermarkPhoto(file, activeProfile, issueLabel, data.category))
    );
    await sanadDb.incidents.add({
      id: createId(),
      lineId: activeProfile.id,
      issueType: data.issueType,
      customTitle: data.issueType === "custom" ? data.title : undefined,
      description: data.description.trim(),
      photos,
      createdAt: Date.now(),
    });
    setModal(null);
    navigateTo("evidence");
    setToast(
      photos.length
        ? `تم حفظ البلاغ ودمغ ${photos.length} صورة بالتوقيت.`
        : "تم حفظ البلاغ في السجل."
    );
  }

  async function handleSaveTicket(data: {
    ticketNumber: string;
    channel: TicketChannel;
    agentResponse: string;
    openedAt: number;
  }) {
    if (!activeProfile) return;
    await sanadDb.tickets.add({
      id: createId(),
      lineId: activeProfile.id,
      ticketNumber: data.ticketNumber,
      channel: data.channel,
      agentResponse: data.agentResponse,
      status: "open",
      openedAt: data.openedAt,
      updatedAt: Date.now(),
    });
    setModal(null);
    navigateTo("tickets");
    setToast("تمت إضافة رقم الشكوى للمتابعة.");
  }

  async function handleTicketStatus(ticket: SupportTicket, status: TicketStatus) {
    await sanadDb.tickets.update(ticket.id, { status, updatedAt: Date.now() });
    setToast("تم تحديث حالة الشكوى.");
  }

  async function handleDeleteLine(profile: LineProfile) {
    if (!window.confirm(`حذف خط "${profile.label}" وكل سجلاته وصوره من هذا الجهاز؟`)) return;
    await deleteLineAndRecords(profile.id);
    setActiveId("");
    setToast("تم حذف الخط وسجلاته.");
  }

  async function handleBackupDownload() {
    setIsBackingUp(true);
    try {
      const payload = await exportSanadBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sanad-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("تم تنزيل النسخة الاحتياطية.");
    } catch {
      setToast("تعذر إنشاء النسخة الاحتياطية.");
    } finally {
      setIsBackingUp(false);
    }
  }

  async function handleBackupRestore(file?: File) {
    if (!file) return;
    setIsRestoring(true);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!window.confirm("سيتم استبدال كل البيانات الحالية بمحتوى النسخة. هل تريد المتابعة؟")) {
        return;
      }
      await restoreSanadBackup(parsed);
      setActiveId("");
      setToast("تم استرجاع النسخة الاحتياطية بنجاح.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "تعذر قراءة ملف النسخة الاحتياطية.");
    } finally {
      setIsRestoring(false);
    }
  }

  async function handleCopyComplaint() {
    try {
      await navigator.clipboard.writeText(complaintText);
      setToast("تم نسخ نص الشكوى الجاهز لـ NTRA.");
    } catch {
      setToast("لم يتمكن المتصفح من النسخ — انسخ النص يدوياً.");
    }
  }

  if (profileQuery === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b121b] text-[#71d9b2]">
        <LoaderCircle size={28} className="animate-spin" />
      </div>
    );
  }

  if (!profiles.length || !activeProfile) {
    return <Onboarding onSubmit={handleSaveProfile} />;
  }

  const speedPct = averageSpeed
    ? Math.min(100, Math.round((averageSpeed / Math.max(activeProfile.subscribedSpeedMbps, 1)) * 100))
    : 0;

  const navItems: { id: View; label: string; icon: typeof Home; badge?: number }[] = [
    { id: "home", label: "الرئيسية", icon: Home },
    { id: "evidence", label: "السجل", icon: FileImage },
    { id: "tickets", label: "الشكاوى", icon: Ticket, badge: escalationCount },
    { id: "export", label: "ملف PDF", icon: FileText },
    { id: "settings", label: "الخطوط", icon: Settings2 },
  ];

  return (
    <>
      <div className="app-shell min-h-screen bg-[#0b121b] text-[#eff5f8] pb-24 md:pb-8 md:pr-64" dir="rtl">
        <a className="app-skip-link" href="#main-content">تخطَّ إلى المحتوى</a>
        {/* Desktop Right Rail */}
        <aside aria-label="القائمة الرئيسية" className="hidden md:flex fixed inset-y-0 right-0 w-64 flex-col border-l border-[#263849] bg-[#0f1924] p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border"
              style={{ borderColor: accent, color: accent, backgroundColor: `${accent}1a` }}
            >
              <ShieldCheck size={22} />
            </span>
            <div>
              <strong className="block text-base leading-tight">سند</strong>
              <span className="text-[11px] text-[#9aabb9]">مساعد شكاوى الاتصالات</span>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-[#263849] bg-[#142130] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#9aabb9]">
              <span>الخط النشط</span>
              <button
                type="button"
                onClick={() => setModal("profile")}
                className="text-[#71d9b2] hover:underline cursor-pointer"
              >
                + خط جديد
              </button>
            </div>
            <select
              value={activeProfile.id}
              onChange={(e) => setActiveId(e.target.value)}
              className="w-full rounded-lg border border-[#263849] bg-[#0b121b] px-2.5 py-2 text-xs font-semibold outline-none"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.provider})
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="التنقل الرئيسي" className="mt-5 space-y-1 flex-1">
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const current = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateTo(id)}
                  aria-current={current ? "page" : undefined}
                  className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                    current
                      ? "bg-[#19283a] text-white border border-[#2e455b]"
                      : "text-[#9aabb9] hover:bg-[#142130] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={18} style={current ? { color: accent } : undefined} />
                    {label}
                  </span>
                  {badge ? (
                    <span className="rounded-full bg-[#f26472] px-2 py-0.5 text-[11px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="rounded-xl border border-[#263849] bg-[#0b121b] p-3 text-[11px] text-[#9aabb9] space-y-1">
            <div className="flex items-center gap-1.5 text-[#71d9b2] font-medium">
              <LockKeyhole size={13} />
              <span>محفوظ محلياً على جهازك</span>
            </div>
            <p>يعمل بدون خوادم أو تسجيل دخول.</p>
          </div>
        </aside>

        {/* Mobile Top Bar */}
        <header className="app-mobile-header md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#263849] bg-[#0f1924]/95 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={20} style={{ color: accent }} />
            <span className="font-bold text-sm">سند</span>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="اختيار الخط"
              value={activeProfile.id}
              onChange={(e) => setActiveId(e.target.value)}
              className="rounded-lg border border-[#263849] bg-[#142130] px-2.5 py-1.5 text-xs font-medium"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} · {p.provider}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setModal("profile")}
              aria-label="إضافة خط"
              className="app-add-line rounded-lg border border-[#263849] bg-[#142130] p-1.5 text-[#71d9b2]"
            >
              <Plus size={16} />
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl p-4 sm:p-6 space-y-6">
          {!isOnline && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#f26472]/50 bg-[#f26472]/10 px-4 py-2.5 text-xs text-[#ffb3ba]">
              <span className="flex items-center gap-2">
                <WifiOff size={16} />
                المتصفح غير متصل بالإنترنت حالياً — يمكنك توثيق الانقطاع والصور محلياً كالمعتاد.
              </span>
              <button
                type="button"
                onClick={handleLogInstantOutage}
                className="shrink-0 rounded-lg bg-[#f26472] px-3 py-1 font-bold text-white cursor-pointer"
              >
                سجّل فصلة الآن
              </button>
            </div>
          )}

          {toast && (
            <div
              role="status"
              className="rounded-xl border border-[#71d9b2]/40 bg-[#142a2b] px-4 py-2.5 text-sm text-[#b9f6df]"
            >
              {toast}
            </div>
          )}

          {/* Active line overview */}
          {view === "home" && <section aria-labelledby="overview-title" className="home-summary rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span id="overview-title" className="home-summary-kicker">نظرة عامة على الخط</span>
                <div className="flex items-center gap-2">
                  <span className="home-provider" style={{ borderColor: accent }}>
                    <ProviderLogo provider={activeProfile.provider} className="home-provider-logo" />
                    {activeProfile.provider}
                  </span>
                  <h1 className="text-lg sm:text-xl font-bold">{activeProfile.label}</h1>
                </div>
                <p className="text-xs text-[#9aabb9]" dir="ltr">
                  {activeProfile.lineNumber} · باقة {activeProfile.subscribedSpeedMbps} Mbps
                  {activeProfile.ownerName ? ` · ${activeProfile.ownerName}` : ""}
                </p>
              </div>

              {escalationCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigateTo("tickets")}
                  className="flex items-center gap-1.5 rounded-xl border border-[#f26472]/50 bg-[#f26472]/15 px-3 py-1.5 text-xs font-bold text-[#ff9aa4] cursor-pointer"
                >
                  <AlertTriangle size={15} />
                  {escalationCount} شكوى جاهزة للتصعيد لـ NTRA (155)
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#263849] bg-[#0f1924] p-3">
                <span className="text-[11px] text-[#9aabb9] block">آخر سرعة مقاسة</span>
                <strong className="text-lg font-bold mt-0.5 block">
                  {latestSpeedTest ? `${latestSpeedTest.downloadMbps} Mbps` : "—"}
                </strong>
                <span className="text-[11px] text-[#9aabb9]">
                  {latestSpeedTest ? `بينج ${latestSpeedTest.pingMs} ms` : "لم يُجرَ فحص"}
                </span>
              </div>

              <div className="rounded-xl border border-[#263849] bg-[#0f1924] p-3">
                <span className="text-[11px] text-[#9aabb9] block">متوسط الالتزام بالباقة</span>
                <strong className="text-lg font-bold mt-0.5 block">
                  {averageSpeed ? `${speedPct}٪` : "—"}
                </strong>
                <span className="text-[11px] text-[#9aabb9]">
                  {averageSpeed
                    ? `${averageSpeed.toFixed(1)} من ${activeProfile.subscribedSpeedMbps} Mbps`
                    : "يُحسب بعد أول فحص"}
                </span>
              </div>

              <div className="rounded-xl border border-[#263849] bg-[#0f1924] p-3">
                <span className="text-[11px] text-[#9aabb9] block">البلاغات والصور</span>
                <strong className="text-lg font-bold mt-0.5 block">{incidents.length}</strong>
                <span className="text-[11px] text-[#9aabb9]">مؤرخة بعلامة مائية</span>
              </div>

              <div className="rounded-xl border border-[#263849] bg-[#0f1924] p-3">
                <span className="text-[11px] text-[#9aabb9] block">الشكاوى المفتوحة</span>
                <strong className="text-lg font-bold mt-0.5 block">{openTicketsCount}</strong>
                <span className="text-[11px] text-[#9aabb9]">
                  من إجمالي {tickets.length} شكوى
                </span>
              </div>
            </div>
          </section>}

          {/* HOME VIEW */}
          {view === "home" && (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={handleRunTest}
                  disabled={isTesting}
                  className="flex items-center gap-3 rounded-2xl border border-[#263849] bg-[#142130] p-4 text-right hover:border-[#71d9b2] transition cursor-pointer disabled:opacity-60"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#71d9b2]/15 text-[#71d9b2]">
                    {isTesting ? <LoaderCircle size={22} className="animate-spin" /> : <Gauge size={22} />}
                  </span>
                  <div>
                    <strong className="block text-sm">
                      {isTesting ? "جارٍ الفحص..." : "فحص السرعة والبينج"}
                    </strong>
                    <span className="text-xs text-[#9aabb9]">قياس وحفظ تلقائي بالوقت</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setModal("incident")}
                  className="flex items-center gap-3 rounded-2xl border border-[#263849] bg-[#142130] p-4 text-right hover:border-[#71d9b2] transition cursor-pointer"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ff9d45]/15 text-[#ff9d45]">
                    <FileImage size={22} />
                  </span>
                  <div>
                    <strong className="block text-sm">سجّل فصلة / صورة</strong>
                    <span className="text-xs text-[#9aabb9]">دمغ التاريخ على صور الراوتر</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setModal("ticket")}
                  className="flex items-center gap-3 rounded-2xl border border-[#263849] bg-[#142130] p-4 text-right hover:border-[#71d9b2] transition cursor-pointer"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#a18aff]/15 text-[#a18aff]">
                    <Ticket size={22} />
                  </span>
                  <div>
                    <strong className="block text-sm">أضف رقم شكوى</strong>
                    <span className="text-xs text-[#9aabb9]">متابعة 48 ساعة للتصعيد</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo("export")}
                  className="flex items-center gap-3 rounded-2xl border border-[#263849] bg-[#142130] p-4 text-right hover:border-[#71d9b2] transition cursor-pointer"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#71d9b2]/15 text-[#71d9b2]">
                    <FileText size={22} />
                  </span>
                  <div>
                    <strong className="block text-sm">ملف الشكوى PDF</strong>
                    <span className="text-xs text-[#9aabb9]">نسخ الشكوى + محضر رسمي</span>
                  </div>
                </button>
              </section>

              <section className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-base">الخط الزمني للأدلة ({timeline.length})</h2>
                  <button
                    type="button"
                    onClick={handleLogInstantOutage}
                    className="rounded-lg border border-[#f26472]/40 bg-[#f26472]/10 px-3 py-1.5 text-xs font-semibold text-[#ff9aa4] hover:bg-[#f26472]/20 cursor-pointer"
                  >
                    + تسجيل انقطاع كامل الآن
                  </button>
                </div>

                {!timeline.length ? (
                  <p className="text-sm text-[#9aabb9] py-6 text-center">
                    لا توجد سجلات لهذا الخط بعد. ابدأ بفحص السرعة أو توثيق أول مشكلة.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {timeline.slice(0, 15).map((entry) => {
                      if (entry.kind === "diagnostic") {
                        const d = entry.item;
                        return (
                          <div
                            key={`d-${d.id}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-3 text-sm"
                          >
                            <div className="flex items-center gap-2.5">
                              <Activity
                                size={17}
                                className={d.isOfflineOutage ? "text-[#f26472]" : "text-[#71d9b2]"}
                              />
                              <div>
                                <strong>
                                  {d.isOfflineOutage
                                    ? "انقطاع كامل للاتصال"
                                    : `سرعة ${d.downloadMbps} Mbps · بينج ${d.pingMs} ms`}
                                </strong>
                                <span className="block text-xs text-[#9aabb9]">
                                  تذبذب {d.jitterMs} ms · فقد {d.packetLossPercent}٪
                                  {d.note ? ` · ${d.note}` : ""}
                                </span>
                              </div>
                            </div>
                            <span className="text-xs text-[#9aabb9]">
                              {formatDateTime(d.timestamp)}
                            </span>
                          </div>
                        );
                      }

                      if (entry.kind === "incident") {
                        const inc = entry.item;
                        return (
                          <div
                            key={`i-${inc.id}`}
                            className="rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-sm text-[#ff9d45]">
                                {inc.issueType === "custom"
                                  ? inc.customTitle || "مشكلة مخصصة"
                                  : ISSUE_LABELS[inc.issueType]}
                              </strong>
                              <span className="text-xs text-[#9aabb9]">
                                {formatDateTime(inc.createdAt)}
                              </span>
                            </div>
                            {inc.description && (
                              <p className="text-xs text-[#d4e0e8]">{inc.description}</p>
                            )}
                            {inc.photos.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {inc.photos.map((photo) => (
                                  <img
                                    key={photo.id}
                                    src={photo.watermarkedDataUrl}
                                    alt={photo.caption}
                                    className="h-20 w-28 rounded-lg object-cover border border-[#263849]"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      }

                      const t = entry.item;
                      const escalatable = isTicketEscalatable(t, now);
                      return (
                        <div
                          key={`t-${t.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-3 text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <Ticket size={17} className="text-[#a18aff]" />
                            <div>
                              <strong dir="ltr">شكوى #{t.ticketNumber}</strong>
                              <span className="block text-xs text-[#9aabb9]">
                                {CHANNEL_LABELS[t.channel]} · {TICKET_STATUS_LABELS[t.status]} ·{" "}
                                {elapsedLabel(t.openedAt, now)}
                              </span>
                            </div>
                          </div>
                          {escalatable && (
                            <span className="rounded-md bg-[#f26472]/20 px-2 py-0.5 text-[11px] font-bold text-[#ff9aa4]">
                              جاهز للتصعيد لـ NTRA
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* EVIDENCE VIEW */}
          {view === "evidence" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">سجل القياسات والصور المؤرخة</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleRunTest}
                    disabled={isTesting}
                    className="rounded-xl border border-[#263849] bg-[#142130] px-3.5 py-2 text-xs font-semibold hover:border-[#71d9b2] cursor-pointer"
                  >
                    {isTesting ? "جارٍ القياس..." : "+ فحص سرعة"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal("incident")}
                    className="rounded-xl bg-[#71d9b2] px-3.5 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
                  >
                    + توثيق صورة / بلاغ
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
                <h3 className="font-bold text-sm text-[#71d9b2]">
                  البلاغات والصور ({incidents.length})
                </h3>
                {!incidents.length ? (
                  <p className="text-xs text-[#9aabb9]">لا توجد بلاغات أو صور مرفقة بعد.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {incidents.map((inc) => (
                      <article
                        key={inc.id}
                        className="rounded-xl border border-[#263849] bg-[#0f1924] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-sm">
                            {inc.issueType === "custom"
                              ? inc.customTitle || "مشكلة مخصصة"
                              : ISSUE_LABELS[inc.issueType]}
                          </strong>
                          <span className="text-[11px] text-[#9aabb9]">
                            {formatDateTime(inc.createdAt)}
                          </span>
                        </div>
                        {inc.description && (
                          <p className="text-xs text-[#c8d5df]">{inc.description}</p>
                        )}
                        {inc.photos.map((photo) => (
                          <figure key={photo.id} className="space-y-1">
                            <img
                              src={photo.watermarkedDataUrl}
                              alt={photo.caption}
                              className="w-full rounded-lg border border-[#263849]"
                            />
                            <figcaption className="text-[11px] text-[#9aabb9]">
                              {photo.caption} · {formatDateTime(photo.capturedAt)}
                            </figcaption>
                          </figure>
                        ))}
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
                <h3 className="font-bold text-sm text-[#71d9b2]">
                  فحوصات الاتصال ({diagnostics.length})
                </h3>
                {!diagnostics.length ? (
                  <p className="text-xs text-[#9aabb9]">لا توجد قياسات مسجلة بعد.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead className="text-[#9aabb9] border-b border-[#263849]">
                        <tr>
                          <th className="py-2 pl-3">التاريخ</th>
                          <th className="py-2 pl-3">التنزيل</th>
                          <th className="py-2 pl-3">البينج</th>
                          <th className="py-2 pl-3">التذبذب</th>
                          <th className="py-2">فقد الحزم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#263849]/60">
                        {diagnostics.map((d) => (
                          <tr key={d.id}>
                            <td className="py-2.5 pl-3">{formatDateTime(d.timestamp)}</td>
                            <td className="py-2.5 pl-3 font-semibold">
                              {d.isOfflineOutage ? (
                                <span className="text-[#f26472]">انقطاع كامل</span>
                              ) : (
                                `${d.downloadMbps} Mbps`
                              )}
                            </td>
                            <td className="py-2.5 pl-3">{d.pingMs} ms</td>
                            <td className="py-2.5 pl-3">{d.jitterMs} ms</td>
                            <td className="py-2.5">{d.packetLossPercent}٪</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TICKETS VIEW */}
          {view === "tickets" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">متابعة الشكاوى والتصعيد لـ 155</h2>
                  <p className="text-xs text-[#9aabb9]">
                    رقم خدمة عملاء {activeProfile.provider}:{" "}
                    {PROVIDER_META[activeProfile.provider].supportPhone} · خط الجهاز القومي: 155
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModal("ticket")}
                  className="rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
                >
                  + إضافة رقم شكوى
                </button>
              </div>

              {!tickets.length ? (
                <div className="rounded-2xl border border-[#263849] bg-[#142130] p-8 text-center text-sm text-[#9aabb9]">
                  لم تسجل أي شكوى بعد. عند اتصالك بمقدم الخدمة احتفظ بالرقم وأضفه هنا لمتابعة مهلة
                  الـ 48 ساعة.
                </div>
              ) : (
                <div className="space-y-3">
                  {tickets.map((t) => {
                    const escalatable = isTicketEscalatable(t, now);
                    return (
                      <article
                        key={t.id}
                        className="rounded-2xl border border-[#263849] bg-[#142130] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <strong className="text-base" dir="ltr">
                              #{t.ticketNumber}
                            </strong>
                            <span className="rounded-md border border-[#263849] bg-[#0f1924] px-2 py-0.5 text-[11px] text-[#c2d0da]">
                              {CHANNEL_LABELS[t.channel]}
                            </span>
                          </div>
                          {escalatable ? (
                            <span className="flex items-center gap-1 rounded-lg bg-[#f26472]/20 px-2.5 py-1 text-xs font-bold text-[#ff9aa4]">
                              <AlertTriangle size={14} />
                              جاهز للتصعيد لـ NTRA
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs text-[#9aabb9]">
                              <Clock3 size={14} />
                              {elapsedLabel(t.openedAt, now)}
                            </span>
                          )}
                        </div>

                        {t.agentResponse && (
                          <p className="rounded-xl bg-[#0f1924] p-3 text-xs text-[#d4e0e8]">
                            رد الموظف: {t.agentResponse}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#9aabb9]">
                            تاريخ الفتح: {formatDateTime(t.openedAt)}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(["open", "closed_unresolved", "resolved"] as TicketStatus[]).map(
                              (status) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => handleTicketStatus(t, status)}
                                  className={`rounded-lg border px-2.5 py-1 transition cursor-pointer ${
                                    t.status === status
                                      ? "border-[#71d9b2] bg-[#71d9b2]/15 text-[#71d9b2] font-bold"
                                      : "border-[#263849] bg-[#0f1924] text-[#9aabb9]"
                                  }`}
                                >
                                  {TICKET_STATUS_LABELS[status]}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* EXPORT VIEW */}
          {view === "export" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">تصدير ملف الإثبات ونص شكوى NTRA</h2>
                  <p className="text-xs text-[#9aabb9]">
                    انسخ النص الجاهز لتطبيق My NTRA أو احفظ محضر الأدلة والصور كملف PDF.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyComplaint}
                    className="flex items-center gap-1.5 rounded-xl border border-[#263849] bg-[#142130] px-4 py-2 text-xs font-bold hover:border-[#71d9b2] cursor-pointer"
                  >
                    <Clipboard size={15} />
                    نسخ نص الشكوى
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
                  >
                    <Printer size={15} />
                    طباعة / حفظ PDF
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
                <span className="text-xs font-semibold text-[#71d9b2] block">
                  معاينة نص الشكوى الرسمي (قابل للتعديل قبل النسخ)
                </span>
                <textarea
                  readOnly
                  rows={14}
                  value={complaintText}
                  className="w-full rounded-xl border border-[#263849] bg-[#0b121b] p-4 text-sm leading-relaxed text-[#eff5f8] outline-none"
                />
              </div>
            </section>
          )}

          {/* SETTINGS & BACKUP VIEW */}
          {view === "settings" && (
            <section className="space-y-5">
              <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">الخطوط المسجلة ({profiles.length})</h2>
                  <button
                    type="button"
                    onClick={() => setModal("profile")}
                    className="flex items-center gap-1 rounded-xl bg-[#71d9b2] px-3 py-1.5 text-xs font-bold text-[#071c16] cursor-pointer"
                  >
                    <Plus size={14} />
                    إضافة خط
                  </button>
                </div>

                <div className="space-y-2.5">
                  {profiles.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="settings-provider-logo">
                          <ProviderLogo provider={p.provider} className="h-7 w-7 object-contain" />
                        </span>
                        <div className="min-w-0">
                        <strong className="text-sm">
                          {p.label} · {p.provider}
                        </strong>
                        <span className="block text-xs text-[#9aabb9]" dir="ltr">
                          {p.lineNumber} · {p.subscribedSpeedMbps} Mbps
                        </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.id === activeProfile.id ? (
                          <span className="flex items-center gap-1 text-xs text-[#71d9b2] font-semibold">
                            <Check size={14} />
                            النشط
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveId(p.id)}
                            className="rounded-lg border border-[#263849] px-2.5 py-1 text-xs cursor-pointer"
                          >
                            تفعيل
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteLine(p)}
                          aria-label={`حذف ${p.label}`}
                          className="rounded-lg border border-[#f26472]/30 p-1.5 text-[#f26472] hover:bg-[#f26472]/15 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
                <h2 className="text-base font-bold">النسخ الاحتياطي ونقل البيانات (JSON)</h2>
                <p className="text-xs text-[#9aabb9]">
                  احفظ نسخة كاملة من خطوطك وقياساتك وصورك المؤرخة كملف JSON أو استرجعها في أي وقت.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    disabled={isBackingUp}
                    onClick={handleBackupDownload}
                    className="flex items-center gap-2 rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
                  >
                    <ArrowDownToLine size={15} />
                    {isBackingUp ? "جارٍ التصدير..." : "تصدير نسخة احتياطية"}
                  </button>

                  <label className="flex items-center gap-2 rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-2 text-xs font-semibold cursor-pointer hover:border-[#71d9b2]">
                    <ArrowUpFromLine size={15} />
                    <span>{isRestoring ? "جارٍ الاسترجاع..." : "استرجاع من ملف JSON"}</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        void handleBackupRestore(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            </section>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="التنقل السفلي"
          className="app-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#263849] bg-[#0f1924]/95 backdrop-blur-sm"
        >
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const current = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                aria-current={current ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center py-2.5 text-[11px] ${
                  current ? "text-white font-bold" : "text-[#9aabb9]"
                }`}
              >
                <Icon size={18} style={current ? { color: accent } : undefined} />
                <span className="mt-1">{label}</span>
                {badge ? (
                  <span className="absolute top-1.5 left-1/4 rounded-full bg-[#f26472] px-1.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {modal === "profile" && (
          <Modal title="إضافة خط جديد" subtitle="حفظ محلي" onClose={closeModal}>
            <ProfileModalForm onSave={handleSaveProfile} onCancel={closeModal} />
          </Modal>
        )}
        {modal === "incident" && (
          <Modal title="توثيق مشكلة أو صورة" subtitle={activeProfile.label} onClose={closeModal}>
            <IncidentModalForm onSave={handleSaveIncident} onCancel={closeModal} />
          </Modal>
        )}
        {modal === "ticket" && (
          <Modal title="إضافة رقم شكوى" subtitle={activeProfile.provider} onClose={closeModal}>
            <TicketModalForm onSave={handleSaveTicket} onCancel={closeModal} />
          </Modal>
        )}
      </div>

      <PrintReport
        profile={activeProfile}
        diagnostics={diagnostics}
        incidents={incidents}
        tickets={tickets}
        now={now}
      />
    </>
  );
}

export default App;
