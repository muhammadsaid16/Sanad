import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  FileImage,
  FileText,
  BarChart3,
  Home,
  LoaderCircle,
  LockKeyhole,
  Plus,
  Settings2,
  ShieldCheck,
  Ticket,
  WifiOff,
} from "lucide-react";
import {
  deleteLineAndRecords,
  exportSanadBackup,
  restoreSanadBackup,
  sanadDb,
  type EvidencePhoto,
  type IssueType,
  type LineProfile,
  type PhotoCategory,
  type SupportTicket,
  type TicketChannel,
  type TicketStatus,
} from "./db/sanad";
import {
  ISSUE_LABELS,
  PROVIDER_META,
  createId,
} from "./lib/constants";
import { runConnectionDiagnostic } from "./lib/diagnostics";
import { validatePhotoFiles, watermarkPhoto } from "./lib/watermark";
import {
  IncidentModalForm,
  Modal,
  ProfileModalForm,
  TicketModalForm,
} from "./components/Modals";
import { Onboarding } from "./components/Onboarding";
import { PrintReport } from "./components/PrintReport";
import { DesignVariants, type DesignVariant } from "./components/DesignVariants";
import { DashboardV3 } from "./components/DashboardV3";
import { useWorkspaceData } from "./hooks/useWorkspaceData";
import { EvidenceView } from "./components/workspace/EvidenceView";
import { TicketsView } from "./components/workspace/TicketsView";
import { ExportView } from "./components/workspace/ExportView";
import { SettingsView } from "./components/workspace/SettingsView";

const AnalyticsPage = lazy(() => import("./components/AnalyticsPage").then(module => ({ default: module.AnalyticsPage })));

type View = "home" | "evidence" | "tickets" | "export" | "settings" | "analytics";

function initialViewFromPath(): View {
  if (typeof window === "undefined") return "home";
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path === "/export") return "export";
  if (path === "/tickets") return "tickets";
  if (path === "/evidence") return "evidence";
  if (path === "/settings") return "settings";
  return "home";
}

function designVariantFromPath(): DesignVariant | null {
  if (typeof window === "undefined") return null;
  const match = window.location.pathname.match(/^\/(v1|v2|v3)\/?$/);
  return match ? (match[1] as DesignVariant) : null;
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
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  if (path.replace(/\/+$/, "") === "/analytics") return <Suspense fallback={<div className="min-h-screen bg-[#eef4fb] p-8 text-[#315fd4]" role="status" dir="rtl">جاري تحميل إحصائيات الزوار…</div>}><AnalyticsPage /></Suspense>;
  return <WorkspaceApp />;
}

function WorkspaceApp() {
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
    if (nextView === "analytics") { window.location.assign("/analytics"); return; }
    setView(nextView);
    const nextPath = nextView === "home" ? "/" : `/${nextView}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ sanadView: nextView }, "", nextPath);
      window.dispatchEvent(new Event("sanad:navigation"));
    }
  }, []);

  const { profileQuery, profiles, activeProfile, diagnostics, incidents, tickets, averageSpeed, escalationCount, complaintText } =
    useWorkspaceData(activeId, now);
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

  const accent = activeProfile ? PROVIDER_META[activeProfile.provider].accent : "#71d9b2";

  const designVariant = designVariantFromPath();
  if (designVariant) return <DesignVariants variant={designVariant} />;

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
          : `سرعة التنزيل التقديرية ${result.downloadMbps} Mbps · زمن استجابة HTTP ${result.pingMs}ms`
      );
    } catch {
      setToast("تعذر إكمال الفحص أو حفظ نتيجته.");
    } finally {
      setIsTesting(false);
    }
  }

  async function handleLogInstantOutage() {
    if (!activeProfile) return;
    try {
      await sanadDb.diagnostics.add({
        id: createId(),
        lineId: activeProfile.id,
        timestamp: Date.now(),
        downloadMbps: 0,
        pingMs: 0,
        jitterMs: 0,
        packetLossPercent: 0,
        isOfflineOutage: true,
        note: "تسجيل انقطاع كامل يدوي",
      });
      setToast("تم توثيق انقطاع كامل بالوقت والتاريخ.");
    } catch {
      setToast("تعذر حفظ الانقطاع على هذا الجهاز.");
    }
  }

  async function handleSaveIncident(data: {
    issueType: IssueType;
    title: string;
    description: string;
    category: PhotoCategory;
    files: File[];
  }) {
    if (!activeProfile) return;
    const fileError = validatePhotoFiles(data.files);
    if (fileError) throw new Error(fileError);
    const issueLabel =
      data.issueType === "custom" ? data.title || "مشكلة مخصصة" : ISSUE_LABELS[data.issueType];
    const photos: EvidencePhoto[] = [];
    for (const file of data.files) {
      photos.push(await watermarkPhoto(file, activeProfile, issueLabel, data.category));
    }
    try {
      await sanadDb.incidents.add({
        id: createId(),
        lineId: activeProfile.id,
        issueType: data.issueType,
        customTitle: data.issueType === "custom" ? data.title : undefined,
        description: data.description.trim(),
        photos,
        createdAt: Date.now(),
      });
    } catch {
      throw new Error("تعذر حفظ البلاغ والصور. قد تكون مساحة التخزين ممتلئة.");
    }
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
    try {
      const updated = await sanadDb.tickets.update(ticket.id, {
        status,
        updatedAt: Date.now(),
      });
      setToast(updated ? "تم تحديث حالة الشكوى." : "لم تعد الشكوى موجودة في السجل.");
    } catch {
      setToast("تعذر تحديث حالة الشكوى على هذا الجهاز.");
    }
  }

  async function handleDeleteLine(profile: LineProfile) {
    if (!window.confirm(`حذف خط "${profile.label}" وكل سجلاته وصوره من هذا الجهاز؟`)) return;
    try {
      await deleteLineAndRecords(profile.id);
      setActiveId("");
      setToast("تم حذف الخط وسجلاته.");
    } catch {
      setToast("تعذر حذف الخط وسجلاته على هذا الجهاز.");
    }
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

  const navItems: { id: View; label: string; icon: typeof Home; badge?: number }[] = [
    { id: "home", label: "الرئيسية", icon: Home },
    { id: "evidence", label: "السجل", icon: FileImage },
    { id: "tickets", label: "الشكاوى", icon: Ticket, badge: escalationCount },
    { id: "export", label: "ملف PDF", icon: FileText },
    { id: "settings", label: "الخطوط", icon: Settings2 },
    { id: "analytics", label: "الإحصائيات", icon: BarChart3 },
  ];

  return (
    <>
      <div className="app-shell app-v3 min-h-screen bg-[#0b121b] text-[#eff5f8] md:pb-8 md:pr-64" dir="rtl">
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
                  aria-label={label}
                  title={label}
                  className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                    current
                      ? "bg-[#19283a] text-white border border-[#2e455b]"
                      : "text-[#9aabb9] hover:bg-[#142130] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={18} style={current ? { color: accent } : undefined} />
                    <span className="app-v3-nav-label">{label}</span>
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
            <p>سجلات الخط والشكاوى تبقى على جهازك.</p>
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
          <div className="app-v3-toolbar">
            <span className={`app-v3-connection ${isOnline ? "is-online" : "is-offline"}`}>
              <i /> {isOnline ? "محفوظ محلياً على جهازك" : "غير متصل بالإنترنت"}
            </span>
            <div>
              <label htmlFor="desktop-active-line">الخط النشط</label>
              <select
                id="desktop-active-line"
                value={activeProfile.id}
                onChange={(event) => setActiveId(event.target.value)}
              >
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.label} · {profile.provider}</option>
                ))}
              </select>
              <button type="button" onClick={() => setModal("profile")} aria-label="إضافة خط جديد" title="إضافة خط جديد"><Plus size={17} aria-hidden="true" /></button>
            </div>
          </div>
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

          {view === "home" && (
            <DashboardV3
              profile={activeProfile}
              diagnostics={diagnostics}
              incidents={incidents}
              tickets={tickets}
              averageSpeed={averageSpeed}
              now={now}
              isOnline={isOnline}
              isTesting={isTesting}
              onRunTest={() => void handleRunTest()}
              onLogOutage={() => void handleLogInstantOutage()}
              onAddIncident={() => setModal("incident")}
              onAddTicket={() => setModal("ticket")}
              onOpenEvidence={() => navigateTo("evidence")}
              onOpenTickets={() => navigateTo("tickets")}
              onOpenExport={() => navigateTo("export")}
            />
          )}

          {view === "evidence" && (
            <EvidenceView
              diagnostics={diagnostics}
              incidents={incidents}
              isTesting={isTesting}
              onRunTest={() => void handleRunTest()}
              onAddIncident={() => setModal("incident")}
            />
          )}

          {view === "tickets" && (
            <TicketsView
              profile={activeProfile}
              tickets={tickets}
              now={now}
              onAddTicket={() => setModal("ticket")}
              onTicketStatus={handleTicketStatus}
            />
          )}

          {view === "export" && (
            <ExportView complaintText={complaintText} onCopyComplaint={handleCopyComplaint} />
          )}

          {view === "settings" && (
            <SettingsView
              profiles={profiles}
              activeProfile={activeProfile}
              isBackingUp={isBackingUp}
              isRestoring={isRestoring}
              onAddProfile={() => setModal("profile")}
              onSelectProfile={setActiveId}
              onDeleteProfile={handleDeleteLine}
              onBackupDownload={handleBackupDownload}
              onBackupRestore={(file) => void handleBackupRestore(file)}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="التنقل السفلي"
          className="app-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-[#263849] bg-[#0f1924]/95 backdrop-blur-sm"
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
