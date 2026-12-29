import { Suspense } from "react";
import { Logo } from "./logo";

/** The frame around Clerk's sign-in and sign-up forms. */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="pegboard flex min-h-dvh flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center lg:h-20">
        <Logo href="/" />
      </header>
      <main className="grid flex-1 place-items-center pt-4 pb-20">
        <Suspense>{children}</Suspense>
      </main>
    </div>
  );
}
