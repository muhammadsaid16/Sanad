import type {
  DiagnosticLog,
  IncidentReport,
  LineProfile,
  SupportTicket,
} from "../db/sanad";
import { formatShortDate } from "./constants";

export function hoursSince(timestamp: number, now: number): number {
  if (!Number.isFinite(timestamp) || !Number.isFinite(now)) return 0;
  return Math.max(0, (now - timestamp) / 3_600_000);
}

export function elapsedLabel(timestamp: number, now: number): string {
 const hours = Math.floor(hoursSince(timestamp, now));
 if (hours < 24) return `${hours} ساعة`; 
  const days = Math.floor(hours / 24);
  const rem = hours % 24;
  return `${days} يوم${rem ? ` و${rem} ساعة` : ""}`;
}

export function isTicketEscalatable(ticket: SupportTicket, now: number): boolean {
  if (ticket.status === "resolved") return false;
  return ticket.status === "closed_unresolved" || hoursSince(ticket.openedAt, now) >= 48;
}

export function computeAverageSpeed(diagnostics: DiagnosticLog[]): number {
  const speedLogs = diagnostics.filter(
  (d) => Number.isFinite(d.downloadMbps) && d.downloadMbps > 0
);
  if (!speedLogs.length) return 0;
  return speedLogs.reduce((sum, d) => sum + d.downloadMbps, 0) / speedLogs.length;
}

export function buildComplaintText(params: {
  profile: LineProfile | undefined;
  diagnostics: DiagnosticLog[];
  incidents: IncidentReport[];
  tickets: SupportTicket[];
  now: number;
}): string {
  const { profile, diagnostics, incidents, tickets, now } = params;
  if (!profile) return "";

  const averageSpeed = computeAverageSpeed(diagnostics);
  const drops = incidents.filter(
    (item) => item.issueType === "unstable" || item.issueType === "dead_line"
  ).length;
  const offlineCount = diagnostics.filter((item) => item.isOfflineOutage).length;

  const speedPct = averageSpeed && Number.isFinite(averageSpeed)
  ? Math.min(100, Math.round((averageSpeed / Math.max(profile.subscribedSpeedMbps, 1)) * 100))
  : 0;

  const speedSummary = averageSpeed
    ? `بلغ متوسط السرعة المقاس ${averageSpeed.toFixed(1)} ميجابت/ث فقط من أصل ${profile.subscribedSpeedMbps} ميجابت/ث (${speedPct}٪ من السرعة المتعاقد عليها).`
    : `تم تسجيل ${diagnostics.length} فحص اتصال موثق بالتاريخ والوقت.`;

  const ticketList = tickets.length
    ? tickets.map((t) => `${t.ticketNumber} (${formatShortDate(t.openedAt)})`).join("، ")
    : "لم يتم تسجيل أرقام شكاوى من مقدم الخدمة بعد";

  const unresolved = tickets
    .filter((t) => t.status !== "resolved")
    .map((t) =>
      t.status === "closed_unresolved"
        ? `الشكوى ${t.ticketNumber} (أُغلقت دون حل)`
        : `الشكوى ${t.ticketNumber} (مفتوحة منذ ${elapsedLabel(t.openedAt, now)})`
    );

  const complaintDate = now
    ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "long" }).format(new Date(now))
    : "—";

  return [
    "السادة/ الجهاز القومي لتنظيم الاتصالات (155)،",
    "تحية طيبة وبعد،",
    "",
    `أتقدم لسيادتكم بشكوى رسمية بخصوص خدمة الإنترنت المقدمة من شركة ${profile.provider} للخط رقم ${profile.lineNumber}${profile.ownerName ? ` باسم ${profile.ownerName}` : ""}.`,
    "",
    `السرعة المتعاقد عليها هي ${profile.subscribedSpeedMbps} ميجابت/ث. ${speedSummary} وقد تم توثيق ${drops} بلاغات انقطاع/تقطيع و${offlineCount} حالة فصل كامل، بإجمالي ${diagnostics.length} قياس اتصال مؤرخ.`,
    "",
    `أرقام الشكاوى لدى مقدم الخدمة: ${ticketList}.${unresolved.length ? ` الحالة الحالية: ${unresolved.join("؛ ")}.` : ""}`,
    "",
    "أرجو من سيادتكم التكرم بفحص جودة الخط ومراجعة سجلات الشركة وإلزامها بحل المشكلة وتعويضي وفقاً للوائح، ومرفق لسيادتكم ملف إثبات يتضمن القياسات والصور المؤرخة وتفاصيل الشكاوى.",
    "",
    "وتفضلوا بقبول فائق الاحترام،",
    `مقدم الشكوى: ${profile.ownerName || "................................"}`,
    `رقم الخط / التواصل: ${profile.lineNumber}`,
    `التاريخ: ${complaintDate}`,
  ].join("\n");
}
