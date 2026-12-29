/** A titled part of a bench view. */
export function Section({
  title,
  count,
  link,
  children,
}: {
  title: string;
  count?: number;
  /** Leads to everything there is on the subject. */
  link?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-extrabold">
          {title}{" "}
          {!!count && (
            // A new number rolls in, because the key makes it a new element.
            <span
              key={count}
              className="inline-block animate-roll font-medium text-muted tabular-nums"
            >
              {count}
            </span>
          )}
        </h3>
        {link}
      </div>
      {children}
    </section>
  );
}
