import { api } from "@convex/_generated/api";
import { getToday } from "@convex/lib/dates";
import { preloadQuery } from "convex/nextjs";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { PublicTools } from "@/components/public-tools";
import { SignInCta } from "@/components/sign-in-cta";

export default async function PublicPage() {
  await connection(); // "Available today" depends on when the page is requested.
  const tools = await preloadQuery(api.tools.listPublic, { today: getToday() });

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20">
      <header className="flex h-20 items-center">
        <Logo href="/" />
      </header>
      <main>
        <section className="pb-16 pt-10 sm:pb-20 sm:pt-16">
          <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
            Borrow what you need. Lend what you don&rsquo;t.
          </h1>
          <p className="mb-8 mt-5 max-w-prose text-lg text-muted">
            LendLoop is where neighbors share the tools that would otherwise sit
            in a shed all year.
          </p>
          <SignInCta />
        </section>
        <section aria-labelledby="available">
          <h2 id="available" className="mb-4 text-xl font-bold">
            Available today
          </h2>
          <PublicTools preloaded={tools} />
        </section>
      </main>
    </div>
  );
}
