const CONTROL =
  "w-full rounded-md border border-line bg-white px-3 py-2 text-base text-ink placeholder:text-muted hover:border-muted focus-visible:border-ink sm:text-sm";

function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

export function TextField({
  label,
  ...props
}: { label: string } & React.ComponentProps<"input">) {
  return (
    <Labelled label={label}>
      <input className={CONTROL} {...props} />
    </Labelled>
  );
}

export function TextAreaField({
  label,
  ...props
}: { label: string } & React.ComponentProps<"textarea">) {
  return (
    <Labelled label={label}>
      <textarea className={CONTROL} rows={3} {...props} />
    </Labelled>
  );
}

/** Options come straight from the `{ value: label }` maps in the catalog. */
export function SelectField({
  label,
  options,
  ...props
}: {
  label: string;
  options: Record<string, string>;
} & React.ComponentProps<"select">) {
  return (
    <Labelled label={label}>
      <select className={CONTROL} {...props}>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </Labelled>
  );
}
