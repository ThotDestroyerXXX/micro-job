"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/help", label: "Help" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
];

/** An open conversation fills the window, so it goes without. */
const isChat = (path: string) => /^\/messages\/[^/]+$/.test(path);

export default function Footer({
  className,
}: Readonly<{ className?: string }>) {
  if (isChat(usePathname())) return null;
  return (
    <footer
      className={cn(
        "border-t bg-white px-4 py-6 text-sm text-gray-600",
        className
      )}
    >
      <nav
        aria-label='About'
        className='flex flex-wrap items-center justify-center gap-x-6 gap-y-2'
      >
        <span className='font-baumans text-lg text-gray-900'>{SITE_NAME}</span>
        {LINKS.map((item) => (
          <Link key={item.href} href={item.href} className='hover:underline'>
            {item.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
