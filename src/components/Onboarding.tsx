import { useState, type CSSProperties, type FormEvent } from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  FileText,
  Gauge,
  LockKeyhole,
  ShieldCheck,
  Ticket,
  Wifi,
} from "lucide-react";
import type { LineProfile, ProviderType } from "../db/sanad";
import { ProviderLogo } from "./ProviderLogo";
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
  const [saveError, setSaveError] = useState("");
  const [activePage, setActivePage] = useState<"profile" | "guide">("profile");
  const [isRailExpanded, setIsRailExpanded] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!lineNumber.trim()) return;

    setSaveError("");
    setBusy(true);
    try {
      await onSubmit({
        label: label.trim() || `خط ${provider}`,
        provider,
        lineNumber: lineNumber.trim(),
        subscribedSpeedMbps: Number(customSpeed) > 0 ? Number(customSpeed) : speed,
        ownerName: ownerName.trim() || undefined,
      });
    } catch {
      setSaveError("تعذر حفظ بيانات الخط على هذا الجهاز. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="setup-page" dir="rtl">
      <a className="setup-skip-link" href="#setup-content">تخطَّ إلى المحتوى</a>
      <aside className={`setup-rail${isRailExpanded ? " is-expanded" : ""}`} aria-label="التنقل في سند">
        <div className="setup-rail-brand">
          <a className="setup-rail-home" href="#top" aria-label="سند، بداية الصفحة">
            <span className="setup-mark"><ShieldCheck size={21} aria-hidden="true" /></span>
            <span>
              <strong>سند</strong>
              <small>توثيق شكاوى الإنترنت</small>
            </span>
          </a>
          <button
            type="button"
            className="setup-rail-toggle"
            aria-label={isRailExpanded ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={isRailExpanded}
            aria-controls="setup-rail-content"
            title={isRailExpanded ? "إغلاق القائمة" : "فتح القائمة"}
            onClick={() => setIsRailExpanded((expanded) => !expanded)}
          >
            <ChevronLeft size={16} className="setup-rail-chevron" aria-hidden="true" />
          </button>
        </div>

        <nav id="setup-rail-content" className="setup-rail-content" aria-label="صفحات سند">
          <p className="setup-rail-label">البداية</p>
          <button
            type="button"
            className={`setup-rail-link${activePage === "profile" ? " is-active" : ""}`}
            aria-pressed={activePage === "profile"}
            aria-label="بيانات الخط"
            title="بيانات الخط"
            onClick={() => setActivePage("profile")}
          >
            <span className="setup-rail-link-icon"><Wifi size={17} aria-hidden="true" /></span>
            <span>بيانات الخط<small>أضف الخط الذي تريد توثيقه</small></span>
          </button>
          <button
            type="button"
            className={`setup-rail-link${activePage === "guide" ? " is-active" : ""}`}
            aria-pressed={activePage === "guide"}
            aria-label="طريقة الاستخدام"
            title="طريقة الاستخدام"
            onClick={() => setActivePage("guide")}
          >
            <span className="setup-rail-link-icon"><FileText size={17} aria-hidden="true" /></span>
            <span>طريقة الاستخدام<small>ما الذي يمكنك تسجيله</small></span>
          </button>
        </nav>

        <div className="setup-rail-note">
          <span className="setup-privacy-icon"><LockKeyhole size={15} aria-hidden="true" /></span>
          <strong>بياناتك على جهازك</strong>
          <p>لا يحتاج سند إلى حساب أو خادم لحفظ سجلاتك.</p>
        </div>
        <div className="setup-rail-footer">سند · مساعد توثيق مستقل</div>
      </aside>

      <main id="setup-content" className={`setup-main${isRailExpanded ? " has-expanded-rail" : ""}`}>
        <nav className="setup-mobile-nav" aria-label="صفحات سند">
          <button
            type="button"
            className={activePage === "profile" ? "is-active" : ""}
            aria-current={activePage === "profile" ? "page" : undefined}
            onClick={() => setActivePage("profile")}
          >
            <Wifi size={17} aria-hidden="true" />
            <span>بيانات الخط</span>
          </button>
          <button
            type="button"
            className={activePage === "guide" ? "is-active" : ""}
            aria-current={activePage === "guide" ? "page" : undefined}
            onClick={() => setActivePage("guide")}
          >
            <FileText size={17} aria-hidden="true" />
            <span>طريقة الاستخدام</span>
          </button>
        </nav>
        <div className="setup-grid">
          {activePage === "profile" ? (
            <>
          <section className="setup-intro" aria-labelledby="setup-title">
            <div className="setup-intro-kicker"><span /> مساعدك وقت المشكلة</div>
            <h1 id="setup-title"><span>سند</span> <b>(Sanad)</b></h1>
            <p className="setup-intro-lead">وثّق مشكلة الإنترنت، واجمع ما تحتاجه لتصعيد شكواك.</p>
            <p className="setup-intro-copy">
              سجّل الانقطاعات ونتائج الفحص وأرقام الشكاوى في مكان واحد. تبقى بياناتك محفوظة على هذا الجهاز.
            </p>
            <div className="setup-intro-caption">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>ابدأ بتسجيل المشكلة، ثم أضف القياسات والتذاكر.</span>
            </div>
          </section>

          <form id="profile-setup" onSubmit={handleSubmit} className="setup-form">
            <div className="setup-form-heading">
              <div>
                <span className="setup-eyebrow">الخطوة الأولى</span>
                <h2>أضف بيانات خط الإنترنت</h2>
              </div>
              <span className="setup-form-step" aria-label="الخطوة الأولى">
                <Check size={15} aria-hidden="true" />
              </span>
            </div>

            <fieldset className="setup-fieldset">
              <legend>شركة الاتصالات</legend>
              <div className="setup-providers">
                {PROVIDERS.map((item) => {
                  const selected = provider === item;
                  const meta = PROVIDER_META[item];
                  const providerAccentStyle = {
                    "--provider-accent": meta.accent,
                  } as CSSProperties & { "--provider-accent": string };
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setProvider(item)}
                      className={`setup-provider${selected ? " is-selected" : ""}`}
                      style={providerAccentStyle}
                    >
                      <span className="setup-provider-top">
                        <span className="setup-provider-mark">
                          <ProviderLogo provider={item} className="setup-provider-logo" />
                        </span>
                        <span className={`setup-provider-dot${selected ? " is-on" : ""}`} />
                      </span>
                      <strong>{item}</strong>
                      <small>{meta.name}</small>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="setup-field-row">
              <label className="setup-field">
                <span>اسم تعريفي للخط</span>
                <input
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="مثال: نت البيت"
                  autoComplete="off"
                />
              </label>
              <label className="setup-field">
                <span>اسم صاحب الخط <small>(اختياري)</small></span>
                <input
                  value={ownerName}
                  onChange={(event) => setOwnerName(event.target.value)}
                  placeholder="لإضافته إلى ملف الشكوى"
                  autoComplete="name"
                />
              </label>
            </div>

            <label className="setup-field setup-line-field">
              <span>رقم الخط الأرضي أو رقم الخدمة <b aria-hidden="true">*</b></span>
              <input
                required
                type="tel"
                dir="ltr"
                inputMode="tel"
                value={lineNumber}
                onChange={(event) => setLineNumber(event.target.value)}
                placeholder="02-XXXXXXX أو 010XXXXXXXX"
                autoComplete="tel"
                aria-describedby="line-number-help"
              />
              <small id="line-number-help">اكتب الرقم المرتبط باشتراك الإنترنت.</small>
            </label>

            <fieldset className="setup-fieldset setup-speed-fieldset">
              <legend>السرعة المتعاقد عليها</legend>
              <div className="setup-speeds">
                {PACKAGE_SPEEDS.map((preset) => {
                  const selected = !customSpeed && speed === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSpeed(preset);
                        setCustomSpeed("");
                      }}
                      className={`setup-speed${selected ? " is-selected" : ""}`}
                    >
                      {preset}<small>Mbps</small>
                    </button>
                  );
                })}
              </div>
              <input
                className="setup-custom-speed"
                type="number"
                min={1}
                max={2000}
                value={customSpeed}
                onChange={(event) => setCustomSpeed(event.target.value)}
                placeholder="أو أدخل سرعة أخرى بالميجابت"
                aria-label="سرعة مخصصة بالميجابت، اختياري"
              />
            </fieldset>

            {saveError && <p className="setup-error" role="alert">{saveError}</p>}

            <button className="setup-submit" type="submit" disabled={busy || !lineNumber.trim()}>
              {busy ? <span className="setup-spinner" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
              {busy ? "جارٍ حفظ بيانات الخط" : "ابدأ التوثيق الآن"}
            </button>
            <p className="setup-form-footnote"><LockKeyhole size={13} aria-hidden="true" /> بيانات الخط والشكاوى والصور لا تُرسل لأي خادم. نقيس الزيارات بمعرّف عشوائي فقط.</p>
          </form>

          <aside id="sanad-guide" className="setup-guide" aria-labelledby="guide-title">
            <div className="setup-guide-heading">
              <span className="setup-guide-shield"><ShieldCheck size={20} aria-hidden="true" /></span>
              <div>
                <span className="setup-eyebrow">ما يمكنك توثيقه</span>
                <h2 id="guide-title">سجّل المشكلة وأرفق الدليل</h2>
              </div>
            </div>
            <p className="setup-guide-copy">
              بعد إضافة الخط، استخدم سند لتسجيل ما يحدث وتجهيز ملخص واضح عند التواصل مع الشركة أو الجهاز القومي لتنظيم الاتصالات.
            </p>

            <div className="setup-guide-list">
              <article className="setup-guide-item">
                <span className="setup-guide-icon"><Gauge size={17} aria-hidden="true" /></span>
                <div>
                  <h3>فحص السرعة وتوثيق الانقطاع</h3>
                  <p>احفظ نتيجة الفحص والوقت، وسجّل صور الراوتر مع علامة زمنية.</p>
                </div>
              </article>
              <article className="setup-guide-item">
                <span className="setup-guide-icon"><Ticket size={17} aria-hidden="true" /></span>
                <div>
                  <h3>متابعة أرقام الشكاوى</h3>
                  <p>احتفظ برقم البلاغ وتاريخ فتحه، وتابع الحالات التي تحتاج إلى تصعيد.</p>
                </div>
              </article>
              <article className="setup-guide-item">
                <span className="setup-guide-icon"><FileText size={17} aria-hidden="true" /></span>
                <div>
                  <h3>نص شكوى وملف PDF</h3>
                  <p>جهّز ملخصاً عربياً وأرفق به سجل القياسات والصور.</p>
                </div>
              </article>
            </div>

            <div className="setup-guide-offline">
              <ArrowDownToLine size={15} aria-hidden="true" />
              <span>تُحفظ السجلات محلياً ويمكنك استخدام التطبيق دون اتصال.</span>
            </div>
          </aside>
            </>
          ) : (
            <section className="setup-help-page" aria-labelledby="help-title">
              <header className="setup-help-heading">
                <span className="setup-guide-shield"><FileText size={20} aria-hidden="true" /></span>
                <div>
                  <span className="setup-eyebrow">سند خطوة بخطوة</span>
                  <h1 id="help-title">طريقة الاستخدام</h1>
                  <p>أضف خطك، ثم سجّل ما يحدث حتى يكون ملخص الشكوى جاهزاً عند الحاجة.</p>
                </div>
              </header>

              <div className="setup-help-steps">
                <article className="setup-help-step">
                  <span className="setup-help-number">١</span>
                  <div>
                    <h2>أضف بيانات الخط</h2>
                    <p>اختر شركة الاتصالات، واكتب رقم الخط وسرعة الباقة. تُستخدم هذه البيانات في سجلاتك ونص الشكوى.</p>
                  </div>
                </article>
                <article className="setup-help-step">
                  <span className="setup-help-number"><Gauge size={19} aria-hidden="true" /></span>
                  <div>
                    <h2>سجّل الفحص أو الانقطاع</h2>
                    <p>شغّل فحص السرعة والبينج، أو وثّق انقطاعاً يدوياً وأرفق صور الراوتر واستهلاك الباقة.</p>
                  </div>
                </article>
                <article className="setup-help-step">
                  <span className="setup-help-number"><Ticket size={19} aria-hidden="true" /></span>
                  <div>
                    <h2>أضف رقم شكوى الشركة</h2>
                    <p>دوّن رقم التذكرة وقناة التواصل ورد الموظف. يتابع سند مدة الشكوى وحالتها.</p>
                  </div>
                </article>
                <article className="setup-help-step">
                  <span className="setup-help-number"><FileText size={19} aria-hidden="true" /></span>
                  <div>
                    <h2>جهّز ملف التصعيد</h2>
                    <p>انسخ نص الشكوى أو اطبع تقرير PDF يضم القياسات والتذاكر والصور المسجلة.</p>
                  </div>
                </article>
              </div>

              <div className="setup-help-footer">
                <p><LockKeyhole size={15} aria-hidden="true" /> تظل السجلات والصور على هذا الجهاز.</p>
                <button type="button" onClick={() => setActivePage("profile")}>
                  ابدأ بإضافة بيانات الخط <ChevronLeft size={16} aria-hidden="true" />
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
