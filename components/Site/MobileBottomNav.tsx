"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Search,
  ChartNoAxesCombined,
  Library,
  Wallet,
} from "lucide-react";

const items = [
  { label: "Home", href: "/", icon: House },
  { label: "Browse", href: "/browse", icon: Search },
  { label: "Charts", href: "/charts", icon: ChartNoAxesCombined },
  { label: "Library", href: "/library", icon: Library },
  { label: "Studio", href: "/dashboard", icon: Wallet },
];

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#140c14]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
                active ? "text-[#60e1c1]" : "text-white/65 hover:text-white"
              }`}
            >
              <item.icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
