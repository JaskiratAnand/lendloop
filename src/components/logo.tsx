import Link from "next/link";

export function Logo({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="shrink-0 rounded-sm text-xl font-extrabold font-stretch-[115%]"
    >
      LendLoop
    </Link>
  );
}
