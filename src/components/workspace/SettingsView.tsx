import { ArrowDownToLine, ArrowUpFromLine, Check, Plus, Trash2 } from "lucide-react";
import type { LineProfile } from "../../db/sanad";
import { ProviderLogo } from "../ProviderLogo";

interface SettingsViewProps {
  profiles: LineProfile[];
  activeProfile: LineProfile;
  isBackingUp: boolean;
  isRestoring: boolean;
  onAddProfile: () => void;
  onSelectProfile: (id: string) => void;
  onDeleteProfile: (profile: LineProfile) => void;
  onBackupDownload: () => void;
  onBackupRestore: (file?: File) => void;
}

export function SettingsView({
  profiles,
  activeProfile,
  isBackingUp,
  isRestoring,
  onAddProfile,
  onSelectProfile,
  onDeleteProfile,
  onBackupDownload,
  onBackupRestore,
}: SettingsViewProps) {
  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#263849] bg-[#142130] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">الخطوط المسجلة ({profiles.length})</h2>
          <button
            type="button"
            onClick={onAddProfile}
            className="flex items-center gap-1 rounded-xl bg-[#71d9b2] px-3 py-1.5 text-xs font-bold text-[#071c16] cursor-pointer"
          >
            <Plus size={14} />
            إضافة خط
          </button>
        </div>

        <div className="space-y-2.5">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#263849] bg-[#0f1924] px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="settings-provider-logo">
                  <ProviderLogo provider={profile.provider} className="h-7 w-7 object-contain" />
                </span>
                <div className="min-w-0">
                  <strong className="text-sm">
                    {profile.label} · {profile.provider}
                  </strong>
                  <span className="block text-xs text-[#9aabb9]" dir="ltr">
                    {profile.lineNumber} · {profile.subscribedSpeedMbps} Mbps
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {profile.id === activeProfile.id ? (
                  <span className="flex items-center gap-1 text-xs text-[#71d9b2] font-semibold">
                    <Check size={14} />
                    النشط
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectProfile(profile.id)}
                    className="rounded-lg border border-[#263849] px-2.5 py-1 text-xs cursor-pointer"
                  >
                    تفعيل
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteProfile(profile)}
                  aria-label={`حذف ${profile.label}`}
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
            onClick={onBackupDownload}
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
              disabled={isRestoring}
              onChange={(event) => {
                onBackupRestore(event.target.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </div>
      </div>
    </section>
  );
}
