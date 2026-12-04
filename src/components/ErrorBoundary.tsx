import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Sanad UI Error:", error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetStorage = async () => {
    if (
      !window.confirm(
        "سيتم حذف بيانات التطبيق المخزنة محلياً على هذا المتصفح لإعادة التشغيل من البداية. هل تريد المتابعة؟"
      )
    ) {
      return;
    }
    try {
      window.localStorage.removeItem("sanad-active-line");
    } catch {
      // Ignore storage access errors in restricted modes
    }
    try {
      await new Promise<void>((resolve) => {
        const req = window.indexedDB.deleteDatabase("SanadTelecomDB");
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    } catch {
      // Ignore IndexedDB errors in restricted modes
    }
    window.location.reload();
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0b121b] text-[#eff5f8] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md rounded-2xl border border-[#263849] bg-[#142130] p-6 space-y-4">
          <div className="flex items-center gap-3 text-[#f26472]">
            <AlertTriangle size={24} />
            <h1 className="text-lg font-bold text-[#eff5f8]">حدث خطأ أثناء تشغيل سند</h1>
          </div>
          <p className="text-sm text-[#c8d5df] leading-relaxed">
            تعذر عرض الواجهة. يمكنك إعادة تحميل الصفحة أو إعادة تهيئة التخزين المحلي إذا استمرت
            المشكلة.
          </p>
          <pre
            dir="ltr"
            className="rounded-xl border border-[#263849] bg-[#0b121b] p-3 text-xs text-[#ffb3ba] overflow-x-auto whitespace-pre-wrap break-words"
          >
            {this.state.error.message || String(this.state.error)}
          </pre>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex items-center gap-1.5 rounded-xl bg-[#71d9b2] px-4 py-2 text-xs font-bold text-[#071c16] cursor-pointer"
            >
              <RotateCcw size={14} />
              إعادة تحميل الصفحة
            </button>
            <button
              type="button"
              onClick={this.handleResetStorage}
              className="flex items-center gap-1.5 rounded-xl border border-[#f26472]/40 bg-[#f26472]/10 px-4 py-2 text-xs font-semibold text-[#ff9aa4] cursor-pointer"
            >
              <Trash2 size={14} />
              إعادة تهيئة البيانات المحلية
            </button>
          </div>
        </div>
      </div>
    );
  }
}
