import type { DiagnosticLog, IncidentReport } from "../../db/sanad";
import { ISSUE_LABELS, formatDateTime } from "../../lib/constants";

interface EvidenceViewProps {
  diagnostics: DiagnosticLog[];
  incidents: IncidentReport[];
  isTesting: boolean;
  onRunTest: () => void;
  onAddIncident: () => void;
}

export function EvidenceView({
  diagnostics,
  incidents,
  isTesting,
  onRunTest,
  onAddIncident,
}: EvidenceViewProps) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">سجل القياسات والصور المؤرخة</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRunTest}
            disabled={isTesting}
            className="rounded-xl border border-[#263849] bg-[#142130] px-3.5 py-2 text-xs font-semibold hover:border-[#71d9b2] cursor-pointer"
          >
            {isTesting ? "جارٍ القياس..." : "+ فحص سرعة"}
          </button>
          <button
            type="button"
            onClick={onAddIncident}
            className="rounded-xl bg-[#71d9b2] px-3.5 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
          >
            + توثيق صورة / بلاغ
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
        <h3 className="font-bold text-sm text-[#71d9b2]">البلاغات والصور ({incidents.length})</h3>
        {!incidents.length ? (
          <p className="text-xs text-[#9aabb9]">لا توجد بلاغات أو صور مرفقة بعد.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {incidents.map((incident) => (
              <article
                key={incident.id}
                className="rounded-xl border border-[#263849] bg-[#0f1924] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm">
                    {incident.issueType === "custom"
                      ? incident.customTitle || "مشكلة مخصصة"
                      : ISSUE_LABELS[incident.issueType]}
                  </strong>
                  <span className="text-[11px] text-[#9aabb9]">
                    {formatDateTime(incident.createdAt)}
                  </span>
                </div>
                {incident.description && (
                  <p className="text-xs text-[#c8d5df]">{incident.description}</p>
                )}
                {incident.photos.map((photo) => (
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
        <h3 className="font-bold text-sm text-[#71d9b2]">فحوصات الاتصال ({diagnostics.length})</h3>
        {!diagnostics.length ? (
          <p className="text-xs text-[#9aabb9]">لا توجد قياسات مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="text-[#9aabb9] border-b border-[#263849]">
                <tr>
                  <th className="py-2 pl-3">التاريخ</th>
                  <th className="py-2 pl-3">التنزيل التقديري</th>
                  <th className="py-2 pl-3">استجابة HTTP</th>
                  <th className="py-2 pl-3">التذبذب</th>
                  <th className="py-2">فشل الطلبات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263849]/60">
                {diagnostics.map((diagnostic) => (
                  <tr key={diagnostic.id}>
                    <td className="py-2.5 pl-3">{formatDateTime(diagnostic.timestamp)}</td>
                    <td className="py-2.5 pl-3 font-semibold">
                      {diagnostic.isOfflineOutage ? (
                        <span className="text-[#f26472]">انقطاع كامل</span>
                      ) : (
                        `${diagnostic.downloadMbps} Mbps`
                      )}
                    </td>
                    <td className="py-2.5 pl-3">{diagnostic.pingMs} ms</td>
                    <td className="py-2.5 pl-3">{diagnostic.jitterMs} ms</td>
                    <td className="py-2.5">
                      {diagnostic.note === "تسجيل انقطاع كامل يدوي"
                        ? "يدوي"
                        : `${diagnostic.packetLossPercent}٪`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
