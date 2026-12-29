import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Overview } from "@/components/bench/overview";

export const metadata: Metadata = { title: "Tools" };

export default async function Page() {
  await auth.protect();
  return <Overview />;
}
