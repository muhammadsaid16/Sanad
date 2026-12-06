import type {
  DiagnosticLog,
  IncidentReport,
  LineProfile,
  SupportTicket,
} from "../db/sanad";
import {
  CHANNEL_LABELS,
  ISSUE_LABELS,
  TICKET_STATUS_LABELS,
  formatDateTime,
} from "../lib/constants";
import { computeAverageSpeed, elapsedLabel } from "../lib/complaint";
import { speedPercentageOfPlan } from "../lib/metrics";

interface PrintReportProps {
  profile: LineProfile;
  diagnostics: DiagnosticLog[];
  incidents: IncidentReport[];
  tickets: SupportTicket[];
  now: number;
}

export function PrintReport({
  profile,
  diagnostics,
  incidents,
  tickets,
  now,
}: PrintReportProps) {
  const avgSpeed = computeAverageSpeed(diagnostics);
  const unresolvedTickets = tickets.filter((ticket) => ticket.status !== "resolved");
  const oldestUnresolvedTicket = unresolvedTickets.reduce<number | undefined>(
    (oldest, ticket) => (oldest === undefined ? ticket.openedAt : Math.min(oldest, ticket.openedAt)),
    undefined
  );
  const allPhotos = incidents.flatMap((incident) =>
    incident.photos.map((photo) => ({
      ...photo,
      issueLabel:
        incident.issueType === "custom"
          ? incident.customTitle || "مشكلة مخصصة"
          : ISSUE_LABELS[incident.issueType],
    }))
  );

  return (
    <article className="print-report" dir="rtl">
      <header className="print-header">
        <div>
          <p className="print-kicker">ملف إثبات وتوثيق شكوى خدمات إنترنت — سند (Sanad)</p>
          <h1>
            {profile.provider} — {profile.lineNumber}
          </h1>
          <p className="print-meta">
            {profile.ownerName ? `صاحب الخط: ${profile.ownerName} | ` : ""}
            السرعة المتعاقد عليها: {profile.subscribedSpeedMbps} Mbps | تاريخ الإصدار:{" "}
            {formatDateTime(now || Date.now())}
          </p>
        </div>
      </header>

      <section className="print-summary-grid">
        <div className="print-box">
          <span>متوسط السرعة المقاس</span>
          <strong>{avgSpeed ? `${avgSpeed.toFixed(1)} Mbps` : "غير مقاس"}</strong>
        </div>
        <div className="print-box">
          <span>نسبة الالتزام بالباقة</span>
          <strong>
            {avgSpeed
              ? `${speedPercentageOfPlan(avgSpeed, profile.subscribedSpeedMbps)}٪`
              : "—"}
          </strong>
        </div>
        <div className="print-box">
          <span>البلاغات والصور</span>
          <strong>{incidents.length}</strong>
        </div>
        <div className="print-box">
          <span>الانقطاعات المسجلة</span>
          <strong>{diagnostics.filter((diagnostic) => diagnostic.isOfflineOutage).length}</strong>
        </div>
        <div className="print-box">
          <span>الشكاوى غير المحلولة</span>
          <strong>{unresolvedTickets.length}</strong>
        </div>
        <div className="print-box">
          <span>مدة أقدم شكوى غير محلولة</span>
          <strong>
            {oldestUnresolvedTicket === undefined
              ? "لا توجد"
              : elapsedLabel(oldestUnresolvedTicket, now || Date.now())}
          </strong>
        </div>
      </section>

      <section className="print-section">
        <h2>سجل أرقام الشكاوى لدى مقدم الخدمة</h2>
        {tickets.length ? (
          <table className="print-table">
            <thead>
              <tr>
                <th>رقم الشكوى</th>
                <th>القناة</th>
                <th>تاريخ الفتح</th>
                <th>المدة المنقضية</th>
                <th>الحالة</th>
                <th>رد الموظف</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td dir="ltr">{t.ticketNumber}</td>
                  <td>{CHANNEL_LABELS[t.channel]}</td>
                  <td>{formatDateTime(t.openedAt)}</td>
                  <td>{elapsedLabel(t.openedAt, now || Date.now())}</td>
                  <td>{TICKET_STATUS_LABELS[t.status]}</td>
                  <td>{t.agentResponse || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>لا توجد شكاوى مسجلة.</p>
        )}
      </section>

      <section className="print-section">
        <h2>سجل فحوصات الاتصال والانقطاع</h2>
        {diagnostics.length ? (
          <table className="print-table">
            <thead>
              <tr>
                <th>التاريخ والوقت</th>
                <th>التنزيل التقديري</th>
                <th>استجابة HTTP</th>
                <th>التذبذب</th>
                <th>فشل الطلبات</th>
                <th>ملاحظة</th>
              </tr>
            </thead>
            <tbody>
              {diagnostics.map((d) => (
                <tr key={d.id}>
                  <td>{formatDateTime(d.timestamp)}</td>
                  <td>{d.isOfflineOutage ? "انقطاع كامل" : `${d.downloadMbps} Mbps`}</td>
                  <td>{d.pingMs} ms</td>
                  <td>{d.jitterMs} ms</td>
                  <td>
                    {d.note === "تسجيل انقطاع كامل يدوي"
                      ? "يدوي"
                      : `${d.packetLossPercent}٪`}
                  </td>
                  <td>{d.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>لا توجد قياسات مسجلة.</p>
        )}
      </section>

      {allPhotos.length > 0 && (
        <section className="print-section">
          <h2>ملحق الصور المؤرخة</h2>
          <div className="print-photos">
            {allPhotos.map((photo) => (
              <figure key={photo.id} className="print-photo-card">
                <img src={photo.watermarkedDataUrl} alt={photo.caption} />
                <figcaption>
                  {photo.caption} — {photo.issueLabel} ({formatDateTime(photo.capturedAt)})
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
