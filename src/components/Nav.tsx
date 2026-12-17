"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

export function Nav({ items }: { items: Item[] }) {
  const path = usePathname();
  return (
    <nav className="-mb-px flex gap-6 overflow-x-auto text-sm">
      {items.map((it) => {
        const active = it.href === "/" ? path === "/" || path.startsWith("/torneos") : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={`whitespace-nowrap border-b-2 pb-3 pt-1 font-medium transition-colors ${
              active ? "border-lime text-white" : "border-transparent text-white/60 hover:text-white"
            }`}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
