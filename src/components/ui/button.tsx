const VARIANTS = {
  primary: "bg-tape text-ink hover:bg-tape-deep",
  secondary: "border border-line bg-white text-ink hover:border-ink",
  quiet: "text-muted hover:bg-panel hover:text-ink",
  danger: "bg-danger text-white hover:opacity-90",
};

export function buttonClass(variant: keyof typeof VARIANTS = "secondary") {
  return `inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]}`;
}

export function Button({
  variant,
  type = "button",
  className = "",
  ...props
}: React.ComponentProps<"button"> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type={type}
      className={`${buttonClass(variant)} ${className}`}
      {...props}
    />
  );
}
