import { api } from "@convex/_generated/api";
import { getToday } from "@convex/lib/dates";
import { preloadQuery } from "convex/nextjs";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { PublicWall } from "@/components/wall/public-wall";

export default async function PublicPage() {
  await connection(); // "Available today" depends on when the page is requested.
  const tools = await preloadQuery(api.tools.listPublic, { today: getToday() });

  return (
    <div className="pegboard min-h-dvh px-5 pb-16 sm:px-8">
      <header className="flex h-16 items-center lg:h-20">
        <Logo href="/" />
      </header>
      <main>
        <PublicWall preloaded={tools}>
          <h1 className="text-[2.5rem] leading-[0.98] font-extrabold tracking-[-0.02em] font-stretch-[112%] max-[22rem]:text-[2.125rem] sm:text-6xl xl:text-[4.25rem]">
            <span className="block">Borrow what you need.</span>{" "}
            <span className="block">Lend what you don&rsquo;t.</span>
          </h1>
        </PublicWall>
      </main>
    </div>
  );
}
