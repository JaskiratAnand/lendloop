/** Opens and closes by growing, so what is below moves along. */
export function Reveal({
  isOpen,
  children,
}: {
  isOpen: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}
      onTransitionEnd={({ target, currentTarget }) => {
        if (isOpen && target === currentTarget) {
          const { matches: isCalm } = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          );
          currentTarget.scrollIntoView({
            block: "nearest",
            behavior: isCalm ? "instant" : "smooth",
          });
        }
      }}
    >
      <div className="min-h-0 overflow-hidden" inert={!isOpen}>
        {children}
      </div>
    </div>
  );
}
