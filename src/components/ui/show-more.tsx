import { Button } from "./button";

/** Below a list from `usePages`. Goes away once everything is there. */
export function ShowMore({
  pages,
  variant,
  children,
}: {
  pages: { hasMore: boolean; isLoading: boolean; showMore: () => void };
  variant?: React.ComponentProps<typeof Button>["variant"];
  children: React.ReactNode;
}) {
  if (!pages.hasMore) return null;
  return (
    <div className="mt-6 flex justify-center">
      <Button
        variant={variant}
        disabled={pages.isLoading}
        onClick={pages.showMore}
      >
        {pages.isLoading ? "Loading…" : children}
      </Button>
    </div>
  );
}
