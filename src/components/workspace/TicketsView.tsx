import { AlertTriangle, Clock3 } from "lucide-react";
import type { LineProfile, SupportTicket, TicketStatus } from "../../db/sanad";
import {
  CHANNEL_LABELS,
  PROVIDER_META,
  TICKET_STATUS_LABELS,
  formatDateTime,
} from "../../lib/constants";
import { elapsedLabel, isTicketEscalatable } from "../../lib/complaint";

interface TicketsViewProps {
  profile: LineProfile;
  tickets: SupportTicket[];
  now: number;
  onAddTicket: () => void;
  onTicketStatus: (ticket: SupportTicket, status: TicketStatus) => void;
}

export function TicketsView({ profile, tickets, now, onAddTicket, onTicketStatus }: TicketsViewProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">متابعة الشكاوى والتصعيد لـ 155</h2>
          <p className="text-xs text-[#9aabb9]">
            رقم خدمة عملاء {profile.provider}: {PROVIDER_META[profile.provider].supportPhone} · خط
            الجهاز القومي: 155
          </p>
        </div>
        <button
          type="button"
          onClick={onAddTicket}
          className="rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
        >
          + إضافة رقم شكوى
        </button>
      </div>

      {!tickets.length ? (
        <div className="rounded-2xl border border-[#263849] bg-[#142130] p-8 text-center text-sm text-[#9aabb9]">
          لم تسجل أي شكوى بعد. عند اتصالك بمقدم الخدمة احتفظ بالرقم وأضفه هنا لمتابعة مهلة الـ 48
          ساعة.
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const escalatable = isTicketEscalatable(ticket, now);
            return (
              <article
                key={ticket.id}
                className="rounded-2xl border border-[#263849] bg-[#142130] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <strong className="text-base" dir="ltr">#{ticket.ticketNumber}</strong>
                    <span className="rounded-md border border-[#263849] bg-[#0f1924] px-2 py-0.5 text-[11px] text-[#c2d0da]">
                      {CHANNEL_LABELS[ticket.channel]}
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
                      {elapsedLabel(ticket.openedAt, now)}
                    </span>
                  )}
                </div>

                {ticket.agentResponse && (
                  <p className="rounded-xl bg-[#0f1924] p-3 text-xs text-[#d4e0e8]">
                    رد الموظف: {ticket.agentResponse}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#9aabb9]">تاريخ الفتح: {formatDateTime(ticket.openedAt)}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["open", "closed_unresolved", "resolved"] as TicketStatus[]).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => onTicketStatus(ticket, status)}
                        className={`rounded-lg border px-2.5 py-1 transition cursor-pointer ${
                          ticket.status === status
                            ? "border-[#71d9b2] bg-[#71d9b2]/15 text-[#71d9b2] font-bold"
                            : "border-[#263849] bg-[#0f1924] text-[#9aabb9]"
                        }`}
                      >
                        {TICKET_STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
