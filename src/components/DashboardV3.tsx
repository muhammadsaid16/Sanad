import {
  Activity,
  ArrowLeft,
  Clock3,
  FileImage,
  FileText,
  Gauge,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Ticket,
  WifiOff,
} from "lucide-react";
import type { DiagnosticLog, IncidentReport, LineProfile, SupportTicket } from "../db/sanad";
import {
  CHANNEL_LABELS,
  ISSUE_LABELS,
  PROVIDER_META,
  TICKET_STATUS_LABELS,
  formatDateTime,
} from "../lib/constants";
import { elapsedLabel, isTicketEscalatable } from "../lib/complaint";
import { speedPercentageOfPlan } from "../lib/metrics";
import { ProviderLogo } from "./ProviderLogo";

interface DashboardV3Props {
  profile: LineProfile;
  diagnostics: DiagnosticLog[];
  incidents: IncidentReport[];
  tickets: SupportTicket[];
  averageSpeed: number;
  now: number;
  isOnline: boolean;
  isTesting: boolean;
  onRunTest: () => void;
  onLogOutage: () => void;
  onAddIncident: () => void;
  onAddTicket: () => void;
  onOpenEvidence: () => void;
  onOpenTickets: () => void;
  onOpenExport: () => void;
}

type TimelineEntry =
  | { kind: "diagnostic"; timestamp: number; item: DiagnosticLog }
  | { kind: "incident"; timestamp: number; item: IncidentReport }
  | { kind: "ticket"; timestamp: number; item: SupportTicket };

export function DashboardV3({
  profile,
  diagnostics,
  incidents,
  tickets,
  averageSpeed,
  now,
  isOnline,
  isTesting,
  onRunTest,
  onLogOutage,
  onAddIncident,
  onAddTicket,
  onOpenEvidence,
  onOpenTickets,
  onOpenExport,
}: DashboardV3Props) {
  const measuredTests = diagnostics.filter((item) => item.downloadMbps > 0 && !item.isOfflineOutage);
  const latestSpeedTest = measuredTests[0];
  const speedPercent = latestSpeedTest
    ? speedPercentageOfPlan(
        latestSpeedTest.downloadMbps,
        profile.subscribedSpeedMbps
      )
    : 0;
  const outageCount = diagnostics.filter((item) => item.isOfflineOutage).length;
  const openTickets = tickets.filter((ticket) => ticket.status !== "resolved");
  const escalationCount = openTickets.filter((ticket) => isTicketEscalatable(ticket, now)).length;
  const accent = PROVIDER_META[profile.provider].accent;

  const timeline: TimelineEntry[] = [
    ...diagnostics.map((item) => ({ kind: "diagnostic" as const, timestamp: item.timestamp, item })),
    ...incidents.map((item) => ({ kind: "incident" as const, timestamp: item.createdAt, item })),
    ...tickets.map((item) => ({ kind: "ticket" as const, timestamp: item.openedAt, item })),
  ].sort((a, b) => b.timestamp - a.timestamp);

  const chartTests = measuredTests.slice(0, 8).reverse();
  const chartMax = Math.max(profile.subscribedSpeedMbps, ...chartTests.map((item) => item.downloadMbps), 1);

  return (
    <div className="dashboard-v3" dir="rtl">
      <header className="dashboard-v3-heading">
        <div>
          <span className="dashboard-v3-eyebrow">مساحة سند · بياناتك محفوظة على جهازك</span>
          <h1>نظرة عامة</h1>
          <p>ملخص حالة الخط وآخر ما تم توثيقه.</p>
        </div>
        <span className="dashboard-v3-private"><ShieldCheck size={16} aria-hidden="true" /> محلي وخاص</span>
      </header>

      <div className="dashboard-v3-grid">
        <section className="dashboard-v3-speed" aria-labelledby="dashboard-v3-speed-title">
          <div className="dashboard-v3-card-heading">
            <div>
              <span className="dashboard-v3-eyebrow">
                {latestSpeedTest ? `آخر فحص · ${formatDateTime(latestSpeedTest.timestamp)}` : "لم يُسجّل فحص بعد"}
              </span>
              <h2 id="dashboard-v3-speed-title">سرعة الإنترنت</h2>
            </div>
            <span className="dashboard-v3-icon"><Gauge size={20} aria-hidden="true" /></span>
          </div>

          <div className="dashboard-v3-speed-value">
            <strong>{latestSpeedTest ? latestSpeedTest.downloadMbps.toFixed(1) : "—"}</strong>
            <span>Mbps</span>
          </div>
          <div className="dashboard-v3-speed-meta">
            <span>من الباقة المتعاقد عليها · {profile.subscribedSpeedMbps} Mbps</span>
            <b>{latestSpeedTest ? `${speedPercent}٪` : "بانتظار أول قياس"}</b>
          </div>
          <div className="dashboard-v3-meter" role="meter" aria-label="نسبة السرعة من الباقة" aria-valuenow={speedPercent} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${speedPercent}%` }} />
          </div>
          {chartTests.length ? (
            <div className="dashboard-v3-chart" role="img" aria-label="آخر قياسات السرعة مقارنة بالباقة">
              {chartTests.map((test) => (
                <div key={test.id} className="dashboard-v3-chart-column" title={`${test.downloadMbps.toFixed(1)} Mbps · ${formatDateTime(test.timestamp)}`}>
                  <span style={{ height: `${Math.max(5, (test.downloadMbps / chartMax) * 100)}%` }} />
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-v3-chart-empty">
              <Activity size={20} aria-hidden="true" />
              <span>سيظهر سجل السرعة هنا بعد أول فحص</span>
            </div>
          )}
          <button className="dashboard-v3-inline-action" type="button" onClick={onRunTest} disabled={isTesting}>
            <Gauge size={16} aria-hidden="true" /> {isTesting ? "جارٍ الفحص…" : "ابدأ فحصاً جديداً"} <ArrowLeft size={15} aria-hidden="true" />
          </button>
        </section>

        <section className="dashboard-v3-line" aria-label="ملخص الخط">
          <div className="dashboard-v3-line-heading">
            <span className="dashboard-v3-provider-mark" style={{ borderColor: `${accent}50`, backgroundColor: `${accent}12` }}>
              <ProviderLogo provider={profile.provider} />
            </span>
            <div>
              <span className="dashboard-v3-eyebrow">الخط النشط · {profile.provider}</span>
              <h2>{profile.label}</h2>
            </div>
            <span className={`dashboard-v3-status ${isOnline ? "is-online" : "is-offline"}`}>
              <i /> {isOnline ? "الجهاز متصل" : "الجهاز غير متصل"}
            </span>
          </div>

          <dl className="dashboard-v3-line-facts">
            <div><dt>رقم الخدمة</dt><dd dir="ltr">{profile.lineNumber}</dd></div>
            <div><dt>الباقة</dt><dd>{profile.subscribedSpeedMbps} Mbps</dd></div>
            <div><dt>متوسط القياس</dt><dd>{averageSpeed ? `${averageSpeed.toFixed(1)} Mbps` : "لا توجد قياسات"}</dd></div>
          </dl>

          <div className="dashboard-v3-outage-note">
            <span className="dashboard-v3-note-icon"><WifiOff size={17} aria-hidden="true" /></span>
            <span><b>{outageCount ? `${outageCount} انقطاع${outageCount === 1 ? " مسجل" : "ات مسجلة"}` : "لم تُسجّل انقطاعات"}</b><small>{outageCount ? "يمكن مراجعة الأوقات في سجل الأدلة." : "سجّل الانقطاع فور حدوثه ليُضاف إلى سجلك."}</small></span>
            <button type="button" onClick={onLogOutage} aria-label="تسجيل انقطاع كامل الآن" title="تسجيل انقطاع كامل الآن"><Plus size={16} aria-hidden="true" /></button>
          </div>
        </section>

        <section className="dashboard-v3-actions" aria-labelledby="dashboard-v3-actions-title">
          <div className="dashboard-v3-card-heading">
            <div><span className="dashboard-v3-eyebrow">ابدأ من هنا</span><h2 id="dashboard-v3-actions-title">إجراء سريع</h2></div>
          </div>
          <div className="dashboard-v3-action-list">
            <button type="button" onClick={onRunTest} disabled={isTesting}>
              <span className="dashboard-v3-action-icon is-blue"><Gauge size={18} aria-hidden="true" /></span>
              <span><b>{isTesting ? "جارٍ فحص السرعة" : "فحص السرعة"}</b><small>تنزيل حتى 2 MB وزمن استجابة HTTP</small></span><ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={onAddIncident}>
              <span className="dashboard-v3-action-icon is-amber"><FileImage size={18} aria-hidden="true" /></span>
              <span><b>وثّق مشكلة</b><small>أضف وصفاً وصورة مؤرخة</small></span><ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={onAddTicket}>
              <span className="dashboard-v3-action-icon is-violet"><Ticket size={18} aria-hidden="true" /></span>
              <span><b>أضف رقم شكوى</b><small>تابع مهلة رد الشركة</small></span><ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={onOpenExport}>
              <span className="dashboard-v3-action-icon is-green"><FileText size={18} aria-hidden="true" /></span>
              <span><b>جهّز ملف التصعيد</b><small>راجع نص الشكوى والأدلة</small></span><ArrowLeft size={16} aria-hidden="true" />
            </button>
          </div>
        </section>

        <section className="dashboard-v3-timeline" aria-labelledby="dashboard-v3-timeline-title">
          <div className="dashboard-v3-card-heading">
            <div><span className="dashboard-v3-eyebrow">ما تم توثيقه على هذا الجهاز</span><h2 id="dashboard-v3-timeline-title">الخط الزمني</h2></div>
            <button className="dashboard-v3-text-button" type="button" onClick={onOpenEvidence}>سجل الأدلة <ArrowLeft size={15} aria-hidden="true" /></button>
          </div>
          {timeline.length ? (
            <ol className="dashboard-v3-timeline-list">
              {timeline.slice(0, 4).map((entry) => {
                if (entry.kind === "diagnostic") {
                  return (
                    <li key={`diagnostic-${entry.item.id}`}>
                      <span className={`dashboard-v3-timeline-icon ${entry.item.isOfflineOutage ? "is-amber" : "is-blue"}`}>
                        {entry.item.isOfflineOutage ? <WifiOff size={16} aria-hidden="true" /> : <Activity size={16} aria-hidden="true" />}
                      </span>
                      <span className="dashboard-v3-timeline-copy">
                        <b>{entry.item.isOfflineOutage ? "انقطاع كامل للاتصال" : "قياس سرعة الاتصال"}</b>
                        <small>
                          {entry.item.isOfflineOutage
                            ? entry.item.note === "تسجيل انقطاع كامل يدوي"
                              ? "تسجيل يدوي"
                              : `تعذر ${entry.item.packetLossPercent}٪ من طلبات الفحص`
                            : `${entry.item.downloadMbps} Mbps · استجابة HTTP ${entry.item.pingMs} ms`}
                        </small>
                      </span>
                      <time>{formatDateTime(entry.timestamp)}</time>
                    </li>
                  );
                }
                if (entry.kind === "incident") {
                  const incidentTitle = entry.item.issueType === "custom" ? entry.item.customTitle || "مشكلة مخصصة" : ISSUE_LABELS[entry.item.issueType];
                  return (
                    <li key={`incident-${entry.item.id}`}>
                      <span className="dashboard-v3-timeline-icon is-amber"><FileImage size={16} aria-hidden="true" /></span>
                      <span className="dashboard-v3-timeline-copy"><b>{incidentTitle}</b><small>{entry.item.photos.length ? `${entry.item.photos.length} صورة موثقة` : entry.item.description || "بلاغ محفوظ"}</small></span>
                      <time>{formatDateTime(entry.timestamp)}</time>
                    </li>
                  );
                }
                return (
                  <li key={`ticket-${entry.item.id}`}>
                    <span className="dashboard-v3-timeline-icon is-violet"><Ticket size={16} aria-hidden="true" /></span>
                    <span className="dashboard-v3-timeline-copy"><b dir="ltr">شكوى #{entry.item.ticketNumber}</b><small>{CHANNEL_LABELS[entry.item.channel]} · {TICKET_STATUS_LABELS[entry.item.status]} · {elapsedLabel(entry.item.openedAt, now)}</small></span>
                    {isTicketEscalatable(entry.item, now) && <span className="dashboard-v3-timeline-badge">جاهزة للتصعيد</span>}
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="dashboard-v3-empty-state">
              <span className="dashboard-v3-empty-icon"><Activity size={19} aria-hidden="true" /></span>
              <span><b>ابدأ بتوثيق حالة الخط</b><small>ستظهر القياسات والبلاغات والشكاوى هنا بترتيب زمني.</small></span>
              <button type="button" onClick={onRunTest}>أول فحص <ArrowLeft size={14} aria-hidden="true" /></button>
            </div>
          )}
        </section>

        <section className={`dashboard-v3-ticket-strip ${escalationCount ? "has-escalation" : ""}`}>
          <span className="dashboard-v3-ticket-strip-icon"><Ticket size={19} aria-hidden="true" /></span>
          <span className="dashboard-v3-ticket-strip-copy">
            <span className="dashboard-v3-eyebrow">متابعة الشكاوى</span>
            <b>{openTickets.length ? `${openTickets.length} شكوى مفتوحة` : "لا توجد شكاوى مفتوحة"}</b>
            <small>{openTickets[0] ? `آخر رقم ${openTickets[0].ticketNumber} · ${elapsedLabel(openTickets[0].openedAt, now)}` : "سجّل رقم شكوى الشركة لمتابعة الرد"}</small>
          </span>
          {escalationCount ? <span className="dashboard-v3-escalation"><Clock3 size={15} aria-hidden="true" /> جاهزة للتصعيد</span> : null}
          <button type="button" onClick={openTickets.length ? onOpenTickets : onAddTicket} aria-label={openTickets.length ? "فتح متابعة الشكاوى" : "إضافة رقم شكوى"} title={openTickets.length ? "متابعة الشكاوى" : "إضافة رقم شكوى"}>
            {openTickets.length ? <ArrowLeft size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          </button>
        </section>
      </div>

      <footer className="dashboard-v3-footer"><span><LockKeyholeIcon /> سجلاتك وصورك محفوظة محلياً على هذا الجهاز</span><button type="button" onClick={onOpenExport}>ملف التصعيد <ArrowLeft size={14} aria-hidden="true" /></button></footer>
    </div>
  );
}

function LockKeyholeIcon() {
  return <LockKeyhole size={14} aria-hidden="true" />;
}
