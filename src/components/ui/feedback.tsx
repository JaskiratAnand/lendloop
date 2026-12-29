import { TriangleAlert } from "lucide-react";

export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex animate-settle items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
    >
      <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  /** The next step, if there is an obvious one. */
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-panel p-5">
      <p className="text-lg font-bold text-balance">{title}</p>
      {children && (
        <div className="mt-1 max-w-prose text-pretty text-muted">
          {children}
        </div>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Rows in the shape of the real ones, so nothing jumps when they load. */
export function ListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="divide-y divide-line [animation-delay:0.2s]"
    >
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex animate-pulse items-center gap-4 py-4">
          <div className="size-14 shrink-0 rounded-md bg-panel" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/3 rounded bg-line" />
            <div className="h-3 w-1/2 rounded bg-panel" />
          </div>
        </div>
      ))}
    </div>
  );
}
