// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import type { LineProfile } from "./db/sanad";

const { useLiveQueryMock } = vi.hoisted(() => ({
  useLiveQueryMock: vi.fn(),
}));

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: useLiveQueryMock,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function mount(node: React.ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(node);
  });
  return {
    container,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("App boot & rendering", () => {
  it("renders Onboarding when no profiles exist", () => {
    useLiveQueryMock.mockImplementation((querier: () => unknown) => {
      expect(typeof querier).toBe("function");
      return [];
    });

    const view = mount(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );

    expect(view.container.textContent).toContain("سند (Sanad)");
    expect(view.container.textContent).toContain("أضف بيانات خط الإنترنت");
    view.unmount();
  });

  it("renders the dashboard when an active profile exists", () => {
    const sampleProfile: LineProfile = {
      id: "line-1",
      label: "نت البيت",
      provider: "WE",
      lineNumber: "02-23456789",
      subscribedSpeedMbps: 100,
      createdAt: 1_700_000_000_000,
    };

    let callIndex = 0;
    useLiveQueryMock.mockImplementation(() => {
      const idx = callIndex++ % 4;
      if (idx === 0) return [sampleProfile];
      return [];
    });

    const view = mount(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );

    expect(view.container.textContent).toContain("نت البيت");
    expect(view.container.textContent).toContain("فحص السرعة والبينج");
    expect(view.container.textContent).toContain("الخط الزمني للأدلة");
    view.unmount();
  });

  it("renders Arabic ErrorBoundary UI instead of blank screen on crash", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    useLiveQueryMock.mockImplementation(() => {
      throw new Error("IndexedDB unavailable");
    });

    const view = mount(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );

    expect(view.container.textContent).toContain("حدث خطأ أثناء تشغيل سند");
    expect(view.container.textContent).toContain("IndexedDB unavailable");
    spy.mockRestore();
    view.unmount();
  });
});
