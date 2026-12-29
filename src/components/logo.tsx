import Link from "next/link";

export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-lg font-bold">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="6" className="fill-tape" />
        <path
          d="M12.5 11.5a4.5 4.5 0 1 0 0 9c3.5 0 4-9 7.5-9a4.5 4.5 0 1 1 0 9c-3.5 0-4-9-7.5-9Z"
          className="fill-none stroke-ink"
          strokeWidth="2.5"
        />
      </svg>
      LendLoop
    </Link>
  );
}
