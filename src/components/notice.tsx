import { Logo } from "./logo";
import { ToolPicture } from "./tool-picture";

/** A whole page with one message: only a painted shape is left on the wall. */
export function Notice({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <div className="pegboard flex min-h-dvh flex-col px-5 pb-16 sm:px-8">
      <header className="flex h-16 items-center lg:h-20">
        <Logo href="/" />
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-wrap items-center justify-center gap-x-16 gap-y-8">
        <ToolPicture
          tool={{ name: "Drill", category: "power_tools" }}
          look="shape"
          className="size-40 sm:size-56"
        />
        <div className="max-w-md">
          <h1 className="text-3xl font-extrabold font-stretch-[112%] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 mb-6 text-lg text-pretty text-board-text">
            {children}
          </p>
          {action}
        </div>
      </main>
    </div>
  );
}
