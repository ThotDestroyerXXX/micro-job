"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", membersOnly: true },
  { href: "/job", label: "Find work", membersOnly: false },
  { href: "/job/manage-applications", label: "My jobs", membersOnly: true },
];

/** The main places, written out where the screen is wide enough. */
export default function NavLinks({ signedIn }: Readonly<{ signedIn: boolean }>) {
  const pathname = usePathname();

  return (
    <nav aria-label='Primary' className='flex shrink-0 gap-1 max-lg:hidden'>
      {LINKS.filter((link) => signedIn || !link.membersOnly).map(
        ({ href, label }) => {
          // "/job" is the search itself; the others also own the pages below
          const active =
            pathname === href ||
            (href !== "/job" && pathname.startsWith(`${href}/`));
          return (
            <Button
              key={href}
              asChild
              variant='ghost'
              size='sm'
              className={cn(
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground"
              )}
            >
              <Link href={href} aria-current={active ? "page" : undefined}>
                {label}
              </Link>
            </Button>
          );
        }
      )}
    </nav>
  );
}
