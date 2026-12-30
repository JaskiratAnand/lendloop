import { api } from "@convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import type { FunctionReturnType } from "convex/server";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { PublicWall } from "@/components/wall/public-wall";

/** Enough to fill the first screens. The browser loads the rest on request. */
const ENOUGH = 12;

/** A page only holds what is available, so it can be empty with more to come. */
async function fetchFirstTools() {
  const tools = [];
  let cursor: string | null = null;
  let isDone = false;
  while (!isDone && tools.length < ENOUGH) {
    const result: FunctionReturnType<typeof api.tools.listPublic> =
      await fetchQuery(api.tools.listPublic, {
        paginationOpts: { numItems: 60, cursor },
      });
    tools.push(...result.page);
    cursor = result.continueCursor;
    isDone = result.isDone;
  }
  return tools;
}

export default async function PublicPage() {
  await connection(); // "Available today" depends on when the page is requested.
  const tools = await fetchFirstTools();

  return (
    <div className="pegboard min-h-dvh px-5 pb-16 sm:px-8">
      <header className="flex h-16 items-center lg:h-20">
        <Logo href="/" />
      </header>
      <main>
        <PublicWall firstTools={tools}>
          <h1 className="text-[2.5rem] leading-[0.98] font-extrabold tracking-[-0.02em] font-stretch-[112%] max-[22rem]:text-[2.125rem] sm:text-6xl xl:text-[4.25rem]">
            <span className="block">Borrow what you need.</span>{" "}
            <span className="block">Lend what you don&rsquo;t.</span>
          </h1>
        </PublicWall>
      </main>
    </div>
  );
}
