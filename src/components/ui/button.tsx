import { Button as BaseButton } from "@ui-sdk/react/button";

const VARIANTS = {
  primary: "border-transparent bg-tool text-ink hover:bg-tool-light",
  secondary: "border-edge bg-white text-ink hover:border-ink",
  quiet: "border-transparent bg-transparent text-ink hover:bg-panel",
  danger: "border-transparent bg-danger text-white hover:bg-danger-deep",
  /** On the green board. */
  board:
    "border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10",
};

const SIZES = {
  small: "h-10 px-4 text-sm",
  normal: "h-11 px-5 text-base",
  large: "h-12 px-6 text-lg",
};

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

/** For dialog triggers and close parts, which are buttons of their own. */
export function buttonClass({
  variant = "secondary",
  size = "small",
}: Look = {}) {
  return `rounded-md font-bold whitespace-nowrap transition-[background-color,border-color,color,scale] duration-150 active:not-data-disabled:scale-[0.98] ${SIZES[size]} ${VARIANTS[variant]}`;
}

type BaseProps = Omit<React.ComponentProps<typeof BaseButton>, "className">;

/**
 * Return a promise from `onClick` and the button waits for it. For a link, pass
 * `render={<Link href="…" />}`.
 */
export function Button({
  variant,
  size,
  isFlush = false,
  ...props
}: BaseProps &
  Look & {
    /** Puts the text, not the button's invisible edge, in line with the rest. */
    isFlush?: boolean;
  }) {
  return (
    <BaseButton
      focusableWhenDisabled
      className={`${buttonClass({ variant, size })} ${isFlush ? "-ml-4" : ""}`}
      {...props}
    />
  );
}

/** The same button without a look, for one that is a part of the layout. */
export function BareButton({
  className,
  ...props
}: BaseProps & { className: string }) {
  return (
    <BaseButton
      focusableWhenDisabled
      className={`bare ${className}`}
      {...props}
    />
  );
}
