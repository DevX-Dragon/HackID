import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-bold text-xl tracking-tight">
      <img src="/brand/icon-rounded.svg" alt="" width={32} height={32} className="h-8 w-8" />
      <span>
        Hack<span className="text-red">ID</span>
      </span>
    </Link>
  );
}
