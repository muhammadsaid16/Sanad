import { useState, type FormEvent } from "react";
import { Check, FileText, Gauge, ShieldCheck, Ticket } from "lucide-react";
import type { LineProfile, ProviderType } from "../db/sanad";
import { PACKAGE_SPEEDS, PROVIDERS, PROVIDER_META } from "../lib/constants";

interface OnboardingProps {
  onSubmit: (data: Omit<LineProfile, "id" | "createdAt">) => Promise<void>;
}

export function Onboarding({ onSubmit }: OnboardingProps) {
  const [provider, setProvider] = useState<ProviderType>("WE");
  const [speed, setSpeed] = useState<number>(30);
  const [customSpeed, setCustomSpeed] = useState("");
  const [label, setLabel] = useState("نت البيت");
  const [lineNumber, setLineNumber] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!lineNumber.trim()) return;
    const resolvedSpeed = Number(customSpeed) > 0 ? Number(customSpeed) : speed;
    setBusy(true);
    try {
      await onSubmit({
        label: label.trim() || `خط ${provider}`,
        provider,
        lineNumber: lineNumber.trim(),
        subscribedSpeedMbps: resolvedSpeed,
        ownerName: ownerName.trim() || undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b121b] text-[#eff5f8] px-4 py-8 md:py-12" dir="rtl">
      <div className="mx-auto max-w-4xl grid gap-6 lg:grid-cols-[1.05fr_1fr] items-start">
        <section className="rounded-2xl border border-[#263849] bg-[#111c28] p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#71d9b2]/15 text-[#71d9b2] border border-[#71d9b2]/30">
              <ShieldCheck size={26} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">سند (Sanad)</h1>
              <p className="text-sm text-[#9aabb9]">مساعد توثيق مشاكل الإنترنت وتصعيد شكاوى 155</p>
            </div>
          </div>

          <p className="text-[#c8d5df] leading-relaxed">
            بدل ما تضيع أرقام الشكاوى ولقطات السرعة بين المكالمات، سند يحفظ لك كل الأدلة محلياً على
            جهازك دون حساب أو خادم، ويجهّزها في ملف شكوى رسمي بضغطة واحدة.
          </p>

          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#182736] text-[#71d9b2]">
                <Gauge size={17} />
              </span>
              <div>
                <h2 className="font-semibold text-sm">فحص سرعة وبينج وتوثيق الانقطاع</h2>
                <p className="text-xs text-[#9aabb9] mt-0.5">
                  احسب النسبة الفعلية من باقتك وسجّل صور الراوتر مدموغة بالوقت والتاريخ تلقائياً.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#182736] text-[#71d9b2]">
                <Ticket size={17} />
              </span>
              <div>
                <h2 className="font-semibold text-sm">متابعة أرقام الشكاوى وتنبيه التصعيد</h2>
                <p className="text-xs text-[#9aabb9] mt-0.5">
                  يحسب عمر الشكوى وينبهك فور مرور 48 ساعة أو إغلاقها دون حل للتصعيد لـ NTRA.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#182736] text-[#71d9b2]">
                <FileText size={17} />
              </span>
              <div>
                <h2 className="font-semibold text-sm">صياغة شكوى رسمية ومحضر PDF</h2>
                <p className="text-xs text-[#9aabb9] mt-0.5">
                  نص عربي جاهز للنسخ في تطبيق My NTRA مع محضر أدلة كامل للطباعة والحفظ PDF.
                </p>
              </div>
            </li>
          </ul>
        </section>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#263849] bg-[#142130] p-6 md:p-8 space-y-5"
        >
          <div>
            <span className="text-xs font-medium text-[#71d9b2]">الخطوة الأولى</span>
            <h2 className="text-xl font-bold mt-1">أضف بيانات خط الإنترنت</h2>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#d4e0e8]">شركة الاتصالات</span>
            <div className="grid grid-cols-2 gap-2.5">
              {PROVIDERS.map((item) => {
                const active = provider === item;
                const meta = PROVIDER_META[item];
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setProvider(item)}
                    className={`rounded-xl border px-3 py-2.5 text-right transition cursor-pointer ${
                      active
                        ? "bg-[#1b2c3e] text-white"
                        : "border-[#263849] bg-[#0f1924] text-[#9aabb9] hover:border-[#3c556e]"
                    }`}
                    style={active ? { borderColor: meta.accent } : undefined}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{item}</span>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.accent }}
                      />
                    </div>
                    <span className="block text-[11px] opacity-80 mt-0.5">{meta.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#c2d0da]">اسم تعريفي للخط</span>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="مثال: نت البيت"
                className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3.5 py-2.5 text-sm outline-none focus:border-[#71d9b2]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#c2d0da]">
                رقم الخط الأرضي / الخدمة <b className="text-[#f26472]">*</b>
              </span>
              <input
                required
                dir="ltr"
                value={lineNumber}
                onChange={(e) => setLineNumber(e.target.value)}
                placeholder="02-2XXXXXXX / 010XXXXXXXX"
                className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3.5 py-2.5 text-sm text-left outline-none focus:border-[#71d9b2]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#c2d0da]">السرعة المتعاقد عليها</span>
            <div className="grid grid-cols-4 gap-2">
              {PACKAGE_SPEEDS.map((preset) => {
                const selected = !customSpeed && speed === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSpeed(preset);
                      setCustomSpeed("");
                    }}
                    className={`rounded-xl border py-2 text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? "border-[#71d9b2] bg-[#71d9b2]/15 text-[#71d9b2]"
                        : "border-[#263849] bg-[#0b121b] text-[#9aabb9] hover:border-[#3c556e]"
                    }`}
                  >
                    {preset} Mbps
                  </button>
                );
              })}
            </div>
            <input
              type="number"
              min={1}
              max={2000}
              value={customSpeed}
              onChange={(e) => setCustomSpeed(e.target.value)}
              placeholder="أو اكتب سرعة مخصصة بالميجابت (اختياري)"
              className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3.5 py-2 text-xs outline-none focus:border-[#71d9b2]"
            />
          </div>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#c2d0da]">
              اسم صاحب الخط <small className="text-[#7f93a3]">(اختياري لترويسة الشكوى)</small>
            </span>
            <input
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="يُستخدم في نص الشكوى وملف PDF"
              className="w-full rounded-xl border border-[#263849] bg-[#0b121b] px-3.5 py-2.5 text-sm outline-none focus:border-[#71d9b2]"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !lineNumber.trim()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#71d9b2] px-4 py-3 text-sm font-bold text-[#071c16] transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            <Check size={17} />
            {busy ? "جارٍ الحفظ..." : "ابدأ التوثيق الآن"}
          </button>
        </form>
      </div>
    </div>
  );
}
