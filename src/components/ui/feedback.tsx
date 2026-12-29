import { TriangleAlert } from "lucide-react";

export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
    >
      <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <div className="mx-auto mt-1 max-w-prose text-sm text-muted">
        {children}
      </div>
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex animate-pulse items-center gap-4 py-5">
          <div className="size-12 rounded-md bg-panel" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 rounded bg-panel" />
            <div className="h-3 w-2/3 rounded bg-panel" />
          </div>
        </div>
      ))}
    </div>
  );
}
