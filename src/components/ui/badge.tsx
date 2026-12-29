const TONES = {
  neutral: "bg-panel text-muted",
  attention: "bg-tape-soft text-ink",
  ok: "bg-ok-soft text-ok",
  danger: "bg-danger-soft text-danger",
};

export type Tone = keyof typeof TONES;

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
