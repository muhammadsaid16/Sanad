import { Clipboard, Printer } from "lucide-react";

interface ExportViewProps {
  complaintText: string;
  onCopyComplaint: () => void;
}

export function ExportView({ complaintText, onCopyComplaint }: ExportViewProps) {
  async function printReport() {
    await document.fonts.ready;
    window.print();
  }

  return (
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
            onClick={onCopyComplaint}
            className="flex items-center gap-1.5 rounded-xl border border-[#263849] bg-[#142130] px-4 py-2 text-xs font-bold hover:border-[#71d9b2] cursor-pointer"
          >
            <Clipboard size={15} />
            نسخ نص الشكوى
          </button>
          <button
            type="button"
            onClick={() => void printReport()}
            className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
          >
            <Printer size={15} />
            طباعة / حفظ PDF
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-3">
        <span className="text-xs font-semibold text-[#71d9b2] block">
          معاينة نص الشكوى الرسمي
        </span>
        <textarea
          readOnly
          rows={14}
          value={complaintText}
          aria-label="نص الشكوى الرسمي"
          className="w-full rounded-xl border border-[#263849] bg-[#0b121b] p-4 text-sm leading-relaxed text-[#eff5f8] outline-none"
        />
      </div>
    </section>
  );
}
