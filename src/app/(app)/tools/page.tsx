import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { ToolsBoard } from "@/components/tools-board";

export const metadata: Metadata = { title: "Tools" };

export default async function Page() {
  await auth.protect();
  return <ToolsBoard />;
}
