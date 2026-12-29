import { Board } from "@/components/board";

/** The wall stays while the pages below change what lies on the bench. */
export default function BoardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Board>{children}</Board>;
}
