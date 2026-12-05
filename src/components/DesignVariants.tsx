import { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clipboard,
  Clock3,
  FileImage,
  FileText,
  Gauge,
  Home,
  LockKeyhole,
  Plus,
  Settings2,
  ShieldCheck,
  Ticket,
  Wifi,
  WifiOff,
} from "lucide-react";
import { ProviderLogo } from "./ProviderLogo";

export type DesignVariant = "v1" | "v2" | "v3";
type DesignPage = "home" | "evidence" | "tickets" | "export" | "settings";

const NAV_ITEMS: { id: DesignPage; label: string; icon: typeof Home }[] = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "evidence", label: "سجل الأدلة", icon: FileImage },
  { id: "tickets", label: "الشكاوى", icon: Ticket },
  { id: "export", label: "ملف التصعيد", icon: FileText },
  { id: "settings", label: "بيانات الخط", icon: Settings2 },
];

const PAGE_TITLES: Record<DesignPage, { title: string; description: string }> = {
  home: { title: "نظرة عامة", description: "ملخص حالة الخط وآخر ما تم توثيقه." },
  evidence: { title: "سجل الأدلة", description: "قياسات الاتصال والبلاغات والصور المؤرخة." },
  tickets: { title: "متابعة الشكاوى", description: "تابع أرقام الشركة واعرف متى يصبح التصعيد جاهزاً." },
  export: { title: "ملف التصعيد", description: "راجع نص الشكوى والأدلة قبل تجهيز ملفك." },
  settings: { title: "بيانات الخط", description: "تفاصيل الخط والنسخ الاحتياطي محفوظة على جهازك." },
};

const VARIANTS: { id: DesignVariant; title: string; short: string }[] = [
  { id: "v1", title: "الدفتر الرسمي", short: "هادئ · تحريري" },
  { id: "v2", title: "إشارة الشبكة", short: "داكن · تشغيلي" },
  { id: "v3", title: "مساعد ميداني", short: "بسيط · للموبايل" },
];

const DEMO_COMPLAINT =
  "أتقدم بشكوى بخصوص عدم استقرار خدمة الإنترنت على خط WE رقم 02-2XXXXXXX. السرعة المتعاقد عليها 30 ميجابت/ث، بينما سجّلت القياسات سرعة متوسطة 4.2 ميجابت/ث. تم فتح شكوى لدى مقدم الخدمة برقم 123456، وما زالت المشكلة قائمة. أرجو فحص الخدمة واتخاذ اللازم.";

function VariantNav({
  page,
  onChange,
}: {
  page: DesignPage;
  onChange: (page: DesignPage) => void;
}) {
  return (
    <nav className="design-page-nav" aria-label="التنقل داخل المعاينة">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-current={page === id ? "page" : undefined}
          title={label}
        >
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function VersionPicker({ active }: { active: DesignVariant }) {
  return (
    <nav className="design-version-picker" aria-label="اختيار شكل التصميم">
      {VARIANTS.map((variant) => (
        <a
          key={variant.id}
          href={`/${variant.id}`}
          aria-current={active === variant.id ? "page" : undefined}
          className={active === variant.id ? "is-active" : undefined}
        >
          <span>{variant.id.toUpperCase()}</span>
          <small>{variant.short}</small>
        </a>
      ))}
    </nav>
  );
}

function OverviewPanel({ onAction }: { onAction: (message: string) => void }) {
  return (
    <div className="design-content-grid">
      <section className="design-speed-card" aria-labelledby="demo-speed-title">
        <div className="design-card-heading">
          <div>
            <span className="design-eyebrow">آخر قياس · اليوم ٧:١١ م</span>
            <h2 id="demo-speed-title">سرعة الإنترنت</h2>
          </div>
          <span className="design-icon-tile"><Gauge size={20} aria-hidden="true" /></span>
        </div>
        <div className="design-speed-value"><strong>4.2</strong><span>Mbps</span></div>
        <div className="design-progress-label"><span>من الباقة المتعاقد عليها</span><b>14٪</b></div>
        <div className="design-progress" role="meter" aria-label="نسبة السرعة من الباقة" aria-valuenow={14} aria-valuemin={0} aria-valuemax={100}>
          <span />
        </div>
        <svg className="design-sparkline" viewBox="0 0 560 90" role="img" aria-label="رسم توضيحي لآخر قياسات السرعة">
          <path className="design-sparkline-area" d="M0 72 C35 70 42 36 82 42 S132 72 164 56 210 62 244 44 288 50 322 28 363 51 398 42 443 55 480 23 524 42 560 16 V90 H0Z" />
          <path className="design-sparkline-line" d="M0 72 C35 70 42 36 82 42 S132 72 164 56 210 62 244 44 288 50 322 28 363 51 398 42 443 55 480 23 524 42 560 16" />
        </svg>
        <div className="design-chart-labels"><span>٦:٠٠ م</span><span>٦:٣٠ م</span><span>٧:٠٠ م</span><span>الآن</span></div>
      </section>

      <section className="design-summary-card" aria-label="ملخص الخط">
        <div className="design-profile-heading">
          <span className="design-provider-mark"><ProviderLogo provider="WE" /></span>
          <div><span className="design-eyebrow">الخط النشط</span><h2>نت البيت · WE</h2></div>
          <span className="design-online"><i /> يعمل</span>
        </div>
        <div className="design-facts">
          <div><span>رقم الخدمة</span><b dir="ltr">02-2XXXXXXX</b></div>
          <div><span>الباقة</span><b>30 Mbps</b></div>
          <div><span>متوسط القياس</span><b>4.2 Mbps</b></div>
        </div>
        <div className="design-issue-note">
          <span className="design-issue-icon"><WifiOff size={17} aria-hidden="true" /></span>
          <div><b>انقطاعان مسجلان</b><span>آخر انقطاع أمس، ٩:٤٢ م</span></div>
          <ArrowUpRight size={17} aria-hidden="true" />
        </div>
      </section>

      <section className="design-actions-card">
        <div className="design-card-heading"><div><span className="design-eyebrow">ابدأ من هنا</span><h2>إجراء سريع</h2></div></div>
        <div className="design-action-list">
          <button type="button" onClick={() => onAction("هذه معاينة تصميم؛ إجراءات الفحص الفعلية متاحة في الصفحة الرئيسية لسند.")}>
            <span className="design-action-icon is-teal"><Gauge size={18} aria-hidden="true" /></span><span><b>فحص السرعة</b><small>سجّل قياساً جديداً</small></span><ArrowLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onAction("هذه معاينة تصميم؛ يمكنك توثيق المشكلة من الصفحة الرئيسية لسند.")}>
            <span className="design-action-icon is-amber"><Plus size={18} aria-hidden="true" /></span><span><b>وثّق مشكلة</b><small>أضف وصفاً وصورة</small></span><ArrowLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onAction("هذه معاينة تصميم؛ أرقام الشكاوى التجريبية لا تُرسل لأي جهة.")}>
            <span className="design-action-icon is-blue"><Ticket size={18} aria-hidden="true" /></span><span><b>أضف رقم شكوى</b><small>تابع مهلة الرد</small></span><ArrowLeft size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      <TimelinePanel />
    </div>
  );
}

function TimelinePanel() {
  return (
    <section className="design-timeline-card">
      <div className="design-card-heading"><div><span className="design-eyebrow">آخر النشاطات</span><h2>الخط الزمني</h2></div><button className="design-text-button" type="button">عرض الكل <ArrowLeft size={15} aria-hidden="true" /></button></div>
      <ol className="design-timeline">
        <li><span className="design-timeline-icon is-teal"><Activity size={16} aria-hidden="true" /></span><div><b>قياس سرعة الاتصال</b><small>4.2 Mbps · بينج 86 ms</small></div><time>اليوم، ٧:١١ م</time></li>
        <li><span className="design-timeline-icon is-amber"><FileImage size={16} aria-hidden="true" /></span><div><b>صورة لمبات الراوتر</b><small>بلاغ: تقطيع متكرر</small></div><time>أمس، ٩:٤٢ م</time></li>
        <li><span className="design-timeline-icon is-blue"><Ticket size={16} aria-hidden="true" /></span><div><b>تم فتح شكوى لدى الشركة</b><small dir="ltr">#123456 · مكالمة خدمة العملاء</small></div><time>٢ ديسمبر</time></li>
      </ol>
    </section>
  );
}

function EvidencePage() {
  return (
    <div className="design-content-grid">
      <section className="design-wide-card">
        <div className="design-card-heading"><div><span className="design-eyebrow">٣ قياسات · بيانات توضيحية</span><h2>فحوصات الاتصال</h2></div><span className="design-icon-tile"><Activity size={19} aria-hidden="true" /></span></div>
        <div className="design-table-wrap"><table className="design-table"><thead><tr><th>التاريخ</th><th>السرعة</th><th>البينج</th><th>فقد الحزم</th><th>الحالة</th></tr></thead><tbody>
          <tr><td>اليوم، ٧:١١ م</td><td><b>4.2 Mbps</b></td><td>86 ms</td><td>2٪</td><td><span className="design-status is-warning">أقل من الباقة</span></td></tr>
          <tr><td>أمس، ٩:٤٢ م</td><td><b>انقطاع</b></td><td>—</td><td>100٪</td><td><span className="design-status is-danger">انقطاع كامل</span></td></tr>
          <tr><td>١ ديسمبر، ٦:٣٠ م</td><td><b>5.1 Mbps</b></td><td>74 ms</td><td>1٪</td><td><span className="design-status is-warning">أقل من الباقة</span></td></tr>
        </tbody></table></div>
      </section>
      <section className="design-evidence-card"><span className="design-eyebrow">صورة مرفقة · أمس ٩:٤٢ م</span><div className="design-router-illustration"><WifiOff size={42} aria-hidden="true" /><span className="router-light is-on" /><span className="router-light" /><span className="router-light is-off" /></div><h2>لمبات الراوتر وقت الانقطاع</h2><p>الصورة مؤرخة ومختومة برقم الخط ونوع المشكلة.</p><span className="design-status is-neutral">تقطيع متكرر</span></section>
    </div>
  );
}

function TicketsPage() {
  return (
    <div className="design-content-grid">
      <section className="design-ticket-card">
        <div className="design-card-heading"><div><span className="design-eyebrow">مقدم الخدمة · WE</span><h2>شكوى <b dir="ltr">#123456</b></h2></div><span className="design-status is-danger">جاهزة للتصعيد</span></div>
        <p>تم التواصل مع خدمة العملاء عبر الهاتف، وما زالت مشكلة ضعف السرعة والانقطاع قائمة.</p>
        <div className="design-ticket-facts"><span><Clock3 size={16} aria-hidden="true" /> مفتوحة منذ ٣ أيام</span><span><Ticket size={16} aria-hidden="true" /> مكالمة · ١١١</span></div>
        <div className="design-deadline"><span>تجاوزت المهلة الإرشادية للمتابعة</span><b>جاهز للتصعيد إلى NTRA · 155</b></div>
      </section>
      <section className="design-next-step-card"><span className="design-icon-tile"><ShieldCheck size={20} aria-hidden="true" /></span><span className="design-eyebrow">الخطوة التالية</span><h2>اجمع القياسات قبل التصعيد</h2><p>أرفق سجل السرعة والانقطاعات ورقم شكوى الشركة في ملف واحد.</p><div className="design-checkline"><Check size={17} aria-hidden="true" /> رقم الشكوى محفوظ</div><div className="design-checkline"><Check size={17} aria-hidden="true" /> ٣ قياسات اتصال موثقة</div><div className="design-checkline is-pending"><Clock3 size={17} aria-hidden="true" /> أضف صورة حديثة للراوتر</div></section>
    </div>
  );
}

function ExportPage({ onAction }: { onAction: (message: string) => void }) {
  return (
    <div className="design-content-grid">
      <section className="design-export-card"><div className="design-card-heading"><div><span className="design-eyebrow">معاينة نص الشكوى</span><h2>شكوى جاهزة للمراجعة</h2></div><span className="design-icon-tile"><FileText size={19} aria-hidden="true" /></span></div><p className="design-complaint-text">{DEMO_COMPLAINT}</p><div className="design-export-actions"><button className="design-primary-button" type="button" onClick={() => onAction("هذه معاينة فقط. في سند الفعلي يمكنك نسخ النص أو طباعة تقريرك.")}><Clipboard size={17} aria-hidden="true" /> نسخ نص الشكوى</button><button className="design-secondary-button" type="button" onClick={() => onAction("هذه معاينة تصميم؛ لا يتم إنشاء تقرير من البيانات التوضيحية.")}><ArrowDownToLine size={17} aria-hidden="true" /> تجهيز ملف PDF</button></div></section>
      <section className="design-report-summary"><span className="design-eyebrow">محتويات الملف</span><h2>ملخص الأدلة</h2><div className="design-report-row"><span>بيانات الخط والباقة</span><Check size={17} aria-hidden="true" /></div><div className="design-report-row"><span>٣ قياسات سرعة وبينج</span><Check size={17} aria-hidden="true" /></div><div className="design-report-row"><span>رقم شكوى الشركة</span><Check size={17} aria-hidden="true" /></div><div className="design-report-row"><span>صورة الراوتر المؤرخة</span><Check size={17} aria-hidden="true" /></div><p><LockKeyhole size={15} aria-hidden="true" /> معاينة ببيانات تجريبية على هذا الجهاز.</p></section>
    </div>
  );
}

function SettingsPage({ onAction }: { onAction: (message: string) => void }) {
  return (
    <div className="design-content-grid">
      <section className="design-settings-card"><div className="design-profile-heading"><span className="design-provider-mark"><ProviderLogo provider="WE" /></span><div><span className="design-eyebrow">الخط النشط</span><h2>نت البيت</h2></div><span className="design-status is-success">WE</span></div><div className="design-facts"><div><span>رقم الخط</span><b dir="ltr">02-2XXXXXXX</b></div><div><span>السرعة المتعاقد عليها</span><b>30 Mbps</b></div><div><span>صاحب الخط</span><b>—</b></div></div><button className="design-secondary-button" type="button" onClick={() => onAction("هذه معاينة تصميم فقط؛ إدارة الخطوط متاحة في سند.")}><Settings2 size={17} aria-hidden="true" /> تعديل بيانات الخط</button></section>
      <section className="design-backup-card"><span className="design-icon-tile"><LockKeyhole size={19} aria-hidden="true" /></span><span className="design-eyebrow">الخصوصية والنسخ الاحتياطي</span><h2>بياناتك تبقى عندك</h2><p>سجلات سند وصورك محفوظة محلياً على هذا الجهاز. صدّر نسخة احتياطية للاحتفاظ بها أو نقلها.</p><button className="design-secondary-button" type="button" onClick={() => onAction("هذه معاينة تصميم؛ النسخ الاحتياطي الفعلي متاح في إعدادات سند.")}><ArrowDownToLine size={17} aria-hidden="true" /> تصدير نسخة احتياطية</button></section>
    </div>
  );
}

function HomePage({ onAction }: { onAction: (message: string) => void }) {
  return (
    <>
      <OverviewPanel onAction={onAction} />
      <section className="design-ticket-strip"><span className="design-ticket-strip-icon"><Ticket size={19} aria-hidden="true" /></span><div><span className="design-eyebrow">متابعة الشكاوى</span><b>شكوى واحدة تحتاج إلى متابعة</b><small>رقم 123456 · مفتوحة منذ ٣ أيام</small></div><span className="design-status is-danger">جاهزة للتصعيد</span></section>
    </>
  );
}

export function DesignVariants({ variant }: { variant: DesignVariant }) {
  const [page, setPage] = useState<DesignPage>("home");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const version = VARIANTS.find(({ id }) => id === variant)!;
  const pageTitle = PAGE_TITLES[page];

  return (
    <div className={`design-showroom design-${variant}`} dir="rtl">
      <div className="design-shell">
        <aside className="design-sidebar">
          <a href="/" className="design-brand" aria-label="العودة إلى تطبيق سند">
            <span className="design-brand-mark"><ShieldCheck size={22} aria-hidden="true" /></span>
            <span><b>سند</b><small>مساعد توثيق الشكاوى</small></span>
          </a>
          <div className="design-sidebar-label">مساحة العمل</div>
          <VariantNav page={page} onChange={setPage} />
          <div className="design-sidebar-profile"><span className="design-provider-mark"><ProviderLogo provider="WE" /></span><span><b>نت البيت</b><small>WE · 30 Mbps</small></span><span className="design-online"><i /> نشط</span></div>
          <div className="design-local-note"><LockKeyhole size={15} aria-hidden="true" /><span>بيانات تجريبية للتصميم<br />بدون بيانات شخصية حقيقية</span></div>
        </aside>

        <main className="design-main">
          <header className="design-header">
            <div className="design-heading-row">
              <div><span className="design-preview-label"><i /> معاينة تصميم · {version.title}</span><h1>{pageTitle.title}</h1><p>{pageTitle.description}</p></div>
              <a href="/" className="design-exit-link">العودة للموقع <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
            <VersionPicker active={variant} />
          </header>

          {page === "home" && <HomePage onAction={setMessage} />}
          {page === "evidence" && <EvidencePage />}
          {page === "tickets" && <TicketsPage />}
          {page === "export" && <ExportPage onAction={setMessage} />}
          {page === "settings" && <SettingsPage onAction={setMessage} />}
          <footer className="design-footer"><span><Wifi size={14} aria-hidden="true" /> سند · توثيق منظم، تصعيد أوضح</span><span>نسخة تصميم {variant.toUpperCase()}</span></footer>
        </main>
      </div>
      {message && <div className="design-toast" role="status">{message}</div>}
    </div>
  );
}
