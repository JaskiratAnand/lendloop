/**
 * A list that fits its own width, not the screen's: stacked rows on the narrow
 * bench, columns that line up on a wide page.
 */
export function RowList({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 divide-y divide-line @2xl:grid-cols-[3.5rem_minmax(0,1fr)_auto_auto] @2xl:gap-x-6">
        {children}
      </ul>
    </div>
  );
}

export function Row({
  picture,
  title,
  headingLevel: Heading,
  status,
  actions,
  footer,
  children,
}: {
  picture: React.ReactNode;
  title: React.ReactNode;
  headingLevel: "h2" | "h3" | "h4";
  status?: React.ReactNode;
  actions?: React.ReactNode;
  /** Takes the full width below the rest. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="col-span-full grid grid-cols-subgrid items-start py-4 @2xl:grid-rows-[auto_1fr]">
      <div className="row-span-4 h-12 *:size-full @2xl:row-span-2">
        {picture}
      </div>
      <Heading className="leading-snug font-bold wrap-break-word">
        {title}
      </Heading>
      <div className="col-start-2 text-sm leading-6 empty:hidden @2xl:col-start-3 @2xl:row-span-2 @2xl:row-start-1">
        {status}
      </div>
      <div className="col-start-2 min-w-0 space-y-1 pt-1 text-sm @2xl:row-start-2">
        {children}
      </div>
      <div className="col-start-2 mt-2 flex flex-wrap gap-2 empty:hidden @2xl:col-start-4 @2xl:row-span-2 @2xl:row-start-1 @2xl:mt-0 @2xl:justify-end">
        {actions}
      </div>
      {footer && <div className="col-span-full">{footer}</div>}
    </li>
  );
}

/** Short facts with a dot between them. Dots that start a line are clipped. */
export function RowFacts({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-muted [clip-path:inset(-8px_-8px_-8px_-5px)]">
      <div className="-ml-4 flex flex-wrap items-center gap-y-1 *:relative *:pl-4 *:before:absolute *:before:left-1.5 *:before:content-['·'/'']">
        {children}
      </div>
    </div>
  );
}
