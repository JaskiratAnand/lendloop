import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { AdminPanel } from "@/components/admin/admin-panel";
import { Header } from "@/components/header";
import { SkipLink } from "@/components/skip-link";

export const metadata: Metadata = { title: "Admin" };

export default async function Page() {
  await auth.protect();
  return (
    <div className="pegboard flex min-h-dvh flex-col">
      <SkipLink targets={["content"]}>Skip to content</SkipLink>
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Header />
      </div>
      <main
        id="content"
        tabIndex={-1}
        className="surface mx-auto w-full max-w-6xl flex-1 rounded-t-2xl px-5 pt-8 pb-16 outline-none sm:px-8"
      >
        <h1 className="mb-5 text-3xl font-extrabold font-stretch-[112%]">
          Admin
        </h1>
        <AdminPanel />
      </main>
    </div>
  );
}
