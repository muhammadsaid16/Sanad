import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, ImagePlus, LoaderCircle, X } from "lucide-react";
import type {
  IssueType,
  LineProfile,
  PhotoCategory,
  ProviderType,
  TicketChannel,
} from "../db/sanad";
import {
  CHANNEL_LABELS,
  ISSUE_LABELS,
  PACKAGE_SPEEDS,
  PHOTO_CATEGORY_LABELS,
  PROVIDERS,
  PROVIDER_META,
} from "../lib/constants";
import { validatePhotoFiles } from "../lib/watermark";
import { ProviderLogo } from "./ProviderLogo";

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ title, subtitle, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelector<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    (focusable ?? dialog)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sanad-dialog-title"
        tabIndex={-1}
        className="sanad-dialog w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#263849] bg-[#142130] p-5 sm:p-6 text-[#eff5f8] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[#263849] pb-4 mb-4">
          <div>
            {subtitle && <p className="text-xs text-[#71d9b2] mb-0.5">{subtitle}</p>}
            <h2 id="sanad-dialog-title" className="text-lg font-bold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg border border-[#263849] p-1.5 text-[#9aabb9] hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function ProfileModalForm({
  onSave,
  onCancel,
}: {
  onSave: (data: Omit<LineProfile, "id" | "createdAt">) => Promise<void>;
  onCancel: () => void;
}) {
  const [provider, setProvider] = useState<ProviderType>("WE");
  const [label, setLabel] = useState("");
  const [lineNumber, setLineNumber] = useState("");
  const [speed, setSpeed] = useState<number>(30);
  const [ownerName, setOwnerName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!lineNumber.trim()) return;
    setError("");
    setBusy(true);
    try {
      await onSave({
        label: label.trim() || `خط ${provider}`,
        provider,
        lineNumber: lineNumber.trim(),
        subscribedSpeedMbps: Math.max(1, speed),
        ownerName: ownerName.trim() || undefined,
      });
    } catch {
      setError("تعذر حفظ بيانات الخط على هذا الجهاز. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-4 gap-2">
        {PROVIDERS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProvider(p)}
            aria-pressed={provider === p}
            className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold cursor-pointer ${
              provider === p
                ? "bg-[#1b2c3e] text-white"
                : "border-[#263849] bg-[#0b121b] text-[#9aabb9]"
            }`}
            style={provider === p ? { borderColor: PROVIDER_META[p].accent } : undefined}
          >
            <ProviderLogo provider={p} className="h-8 w-8 object-contain" />
            <span>{p}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">اسم تعريفي</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="مثال: راوتر الشغل"
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          />
        </label>
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">
            رقم الخط <b className="text-[#f26472]">*</b>
          </span>
          <input
            required
            dir="ltr"
            value={lineNumber}
            onChange={(e) => setLineNumber(e.target.value)}
            placeholder="02-2XXXXXXX"
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm text-left outline-none focus:border-[#71d9b2]"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">سرعة الباقة (Mbps)</span>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          >
            {PACKAGE_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s} ميجابت/ث
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">اسم صاحب الخط (اختياري)</span>
          <input
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="الاسم الثلاثي"
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          />
        </label>
      </div>

      {error && <p role="alert" className="text-xs text-[#f26472]">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#263849] px-4 py-2 text-sm text-[#c2d0da] cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="submit"
          disabled={busy || !lineNumber.trim()}
          className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-sm font-bold text-[#071c16] disabled:opacity-50 cursor-pointer"
        >
          <Check size={16} />
          حفظ الخط
        </button>
      </div>
    </form>
  );
}

export function IncidentModalForm({
  onSave,
  onCancel,
}: {
  onSave: (data: {
    issueType: IssueType;
    title: string;
    description: string;
    category: PhotoCategory;
    files: File[];
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [issueType, setIssueType] = useState<IssueType>("unstable");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<PhotoCategory>("router_leds");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const fileError = validatePhotoFiles(files);
    if (fileError) {
      setError(fileError);
      return;
    }
    setBusy(true);
    try {
      await onSave({ issueType, title: title.trim(), description, category, files });
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ البلاغ على هذا الجهاز.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="space-y-1 block">
        <span className="text-xs text-[#c2d0da]">نوع المشكلة</span>
        <select
          value={issueType}
          onChange={(e) => setIssueType(e.target.value as IssueType)}
          className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2.5 text-sm outline-none focus:border-[#71d9b2]"
        >
          {Object.entries(ISSUE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {issueType === "custom" && (
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">
            عنوان المشكلة <b className="text-[#f26472]">*</b>
          </span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="اكتب وصفًا مختصرًا"
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          />
        </label>
      )}

      <label className="space-y-1 block">
        <span className="text-xs text-[#c2d0da]">تفاصيل الملاحظة</span>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="مثال: لمبة DSL تفصل كل 20 دقيقة أو انخفاض السرعة وقت الذروة..."
          maxLength={1200}
          className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">تصنيف الصورة</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PhotoCategory)}
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          >
            {Object.entries(PHOTO_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">صورة أو لقطة شاشة</span>
          <span className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#3b5369] bg-[#0b121b] px-3 py-2 text-xs text-[#d4e0e8] cursor-pointer hover:border-[#71d9b2]">
            <ImagePlus size={16} className="text-[#71d9b2]" />
            <span>{files.length ? `${files.length} صورة محددة` : "اختر أو التقط صورة"}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const selectedFiles = Array.from(e.target.files ?? []);
                const fileError = validatePhotoFiles(selectedFiles);
                setFiles(selectedFiles);
                setError(fileError ?? "");
                e.target.value = "";
              }}
            />
          </span>
        </label>
      </div>

      <p className="text-[11px] text-[#9aabb9]">
        يمكن إرفاق 5 صور، بحد 10 ميجابايت للصورة و20 ميجابايت إجمالاً. تُضغط الصور محلياً وتُدمغ بالتاريخ والوقت ورقم الخط.
      </p>

      {error && (
        <p role="alert" className="text-xs text-[#f26472]">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#263849] px-4 py-2 text-sm text-[#c2d0da] cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-sm font-bold text-[#071c16] disabled:opacity-50 cursor-pointer"
        >
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}
          {busy ? "جارٍ المعالجة..." : "حفظ التوثيق"}
        </button>
      </div>
    </form>
  );
}

export function TicketModalForm({
  onSave,
  onCancel,
}: {
  onSave: (data: {
    ticketNumber: string;
    channel: TicketChannel;
    agentResponse: string;
    openedAt: number;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [ticketNumber, setTicketNumber] = useState("");
  const [channel, setChannel] = useState<TicketChannel>("call");
  const [openedInput, setOpenedInput] = useState("");
  const [agentResponse, setAgentResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ticketNumber.trim()) return;
    const openedAt = openedInput ? new Date(openedInput).getTime() : Date.now();
    if (!Number.isFinite(openedAt)) {
      setError("تاريخ فتح الشكوى غير صالح.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onSave({
        ticketNumber: ticketNumber.trim(),
        channel,
        agentResponse: agentResponse.trim(),
        openedAt,
      });
    } catch {
      setError("تعذر حفظ رقم الشكوى على هذا الجهاز. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">
            رقم الشكوى <b className="text-[#f26472]">*</b>
          </span>
          <input
            required
            dir="ltr"
            value={ticketNumber}
            onChange={(e) => setTicketNumber(e.target.value)}
            placeholder="مثال: 1-23456789"
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm text-left outline-none focus:border-[#71d9b2]"
          />
        </label>

        <label className="space-y-1 block">
          <span className="text-xs text-[#c2d0da]">وسيلة التواصل</span>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as TicketChannel)}
            className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
          >
            {Object.entries(CHANNEL_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="space-y-1 block">
        <span className="text-xs text-[#c2d0da]">تاريخ فتح الشكوى (اتركه فارغاً للوقت الحالي)</span>
        <input
          type="datetime-local"
          value={openedInput}
          onChange={(e) => setOpenedInput(e.target.value)}
          className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
        />
      </label>

      <label className="space-y-1 block">
        <span className="text-xs text-[#c2d0da]">رد موظف خدمة العملاء (اختياري)</span>
        <textarea
          rows={3}
          value={agentResponse}
          onChange={(e) => setAgentResponse(e.target.value)}
          placeholder="مثال: طلب إعادة تشغيل الراوتر وأكد وجود عطل عام بالسنترال..."
          maxLength={600}
          className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3 py-2 text-sm outline-none focus:border-[#71d9b2]"
        />
      </label>

      {error && <p role="alert" className="text-xs text-[#f26472]">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#263849] px-4 py-2 text-sm text-[#c2d0da] cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="submit"
          disabled={busy || !ticketNumber.trim()}
          className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-sm font-bold text-[#071c16] disabled:opacity-50 cursor-pointer"
        >
          <Check size={16} />
          حفظ الشكوى
        </button>
      </div>
    </form>
  );
}
