// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startVisitorTracking } from "../analytics";

let stop: (() => void) | undefined;
const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
function payload(index = -1) { return JSON.parse(fetchMock.mock.calls.at(index)![1].body); }
function navigate(path: string) { history.pushState({}, "", path); window.dispatchEvent(new Event("sanad:navigation")); }
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); history.replaceState({}, "", "/");
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  vi.stubGlobal("fetch", fetchMock); fetchMock.mockClear();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  Object.defineProperty(navigator, "doNotTrack", { value: undefined, configurable: true });
});
afterEach(() => { stop?.(); stop = undefined; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("anonymous traffic collection", () => {
  it("sends only allowlisted paths without query strings and excludes the admin page", () => {
    history.replaceState({}, "", "/?lineNumber=private");
    stop = startVisitorTracking();
    expect(payload().path).toBe("/");
    expect(Object.keys(payload()).sort()).toEqual(["device", "eventId", "path", "sessionId", "source", "type", "visitorId"]);
    const firstSession = payload().sessionId;
    navigate("/evidence?ticket=private"); expect(payload().path).toBe("/evidence"); expect(payload().sessionId).toBe(firstSession);
    navigate("/analytics"); vi.advanceTimersByTime(60_000); expect(fetchMock).toHaveBeenCalledTimes(2);
    navigate("/"); expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("retains the visitor on reload, while creating a new view in the same session", () => {
    stop = startVisitorTracking(); const first = payload(); stop?.();
    stop = startVisitorTracking(); const second = payload();
    expect(second.visitorId).toBe(first.visitorId); expect(second.sessionId).toBe(first.sessionId);
    expect(second.eventId).not.toBe(first.eventId); expect(second.type).toBe("pageview");
  });

  it("starts a new visit after returning from 30 minutes of inactivity", () => {
    stop = startVisitorTracking(); const first = payload();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    vi.advanceTimersByTime(31 * 60_000); expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible"); document.dispatchEvent(new Event("visibilitychange"));
    expect(payload().sessionId).not.toBe(first.sessionId); expect(payload().visitorId).toBe(first.visitorId);
    expect(payload().type).toBe("pageview");
  });

  it("counts a tab opened in the background when it first becomes visible", () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden"); stop = startVisitorTracking();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible"); document.dispatchEvent(new Event("visibilitychange"));
    expect(payload().type).toBe("pageview");
  });

  it("respects Do Not Track without creating a visitor identifier", () => {
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true }); stop = startVisitorTracking();
    expect(fetchMock).not.toHaveBeenCalled(); expect(localStorage.getItem("sanad-visitor-id")).toBeNull();
  });
});
