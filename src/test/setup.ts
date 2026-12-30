import { cleanup } from "@testing-library/react";
import { toast } from "@ui-sdk/react/toast";
import { afterEach, beforeEach, vi } from "vitest";
import { backend } from "./backend";

declare global {
  var __UI_SDK_STRICT__: boolean | undefined;
}
globalThis.__UI_SDK_STRICT__ = true;

// What jsdom lacks and popups need.
HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  }),
);

vi.mock("convex/react", async () => {
  const { getFunctionName } = await import("convex/server");
  const { useMemo, useState, useSyncExternalStore } = await import("react");
  const { backend } = await import("./backend");
  return {
    useQuery: (
      query: Parameters<typeof getFunctionName>[0],
      args: Record<string, unknown> | "skip" = {},
    ) =>
      useSyncExternalStore(backend.subscribe, () =>
        args === "skip"
          ? undefined
          : backend.read(getFunctionName(query), args),
      ),
    /** Tests answer with the whole list, and this hands it out in pages. */
    usePaginatedQuery: (
      query: Parameters<typeof getFunctionName>[0],
      args: Record<string, unknown>,
      { initialNumItems }: { initialNumItems: number },
    ) => {
      const [count, setCount] = useState(initialNumItems);
      const all = useSyncExternalStore(backend.subscribe, () =>
        backend.read(getFunctionName(query), args),
      ) as unknown[] | undefined;
      const results = useMemo(() => all?.slice(0, count) ?? [], [all, count]);
      return {
        results,
        status: !all
          ? "LoadingFirstPage"
          : all.length > count
            ? "CanLoadMore"
            : "Exhausted",
        loadMore: (more: number) => setCount(count + more),
      };
    },
    useMutation: (mutation: Parameters<typeof getFunctionName>[0]) =>
      backend.mutation(getFunctionName(mutation)),
  };
});

vi.mock("@clerk/nextjs", () => {
  const UserButton = Object.assign(() => null, {
    MenuItems: () => null,
    Link: () => null,
  });
  return { UserButton };
});

// Next.js re-renders these hooks when `history` changes. So does this.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  for (const name of ["pushState", "replaceState"] as const) {
    const change = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      change(...args);
      listeners.forEach((listener) => listener());
    };
  }
  const useLocation = (part: "search" | "pathname") =>
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => window.location[part],
    );
  return {
    usePathname: () => useLocation("pathname"),
    useSearchParams: () => new URLSearchParams(useLocation("search")),
  };
});

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date"],
    now: Date.parse("2026-06-15T12:00:00Z"),
  });
});

afterEach(() => {
  cleanup();
  toast.dismiss();
  backend.reset();
  window.history.replaceState(null, "", "/");
  vi.useRealTimers();
});
