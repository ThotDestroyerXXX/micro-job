"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const PAGES = [
  {
    href: "/profile",
    label: "Profile",
    sections: [
      ["about", "About"],
      ["skills", "Skills"],
      ["availability", "Availability"],
      ["reviews", "Reviews"],
    ],
  },
  {
    href: "/profile/settings",
    label: "Settings",
    sections: [
      ["contact", "Contact"],
      ["emails", "Emails"],
      ["password", "Password"],
      ["blocked", "Blocked"],
      ["data", "Your data"],
      ["delete", "Delete account"],
    ],
  },
];

/**
 * The two pages of one's own profile and what is on them. Down the side where
 * there is room; across the top, with only this page's sections, on a phone.
 */
export default function ProfileMenu() {
  const pathname = usePathname();

  return (
    <nav
      aria-label='Profile and settings'
      className='text-sm md:sticky md:top-24 md:self-start'
    >
      <ul className='grid grid-cols-2 gap-2 md:block md:space-y-5'>
        {PAGES.map((page) => {
          const current = pathname === page.href;
          return (
            <li key={page.href} className='max-md:contents'>
              <Link
                href={page.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "block rounded-md px-3 py-1.5 font-semibold max-md:row-start-1 max-md:border max-md:bg-card max-md:text-center",
                  current ? "bg-accent max-md:bg-accent" : "hover:bg-accent/50"
                )}
              >
                {page.label}
              </Link>
              <ul
                className={cn(
                  "flex flex-wrap max-md:col-span-2 max-md:row-start-2 md:mt-1 md:block",
                  !current && "max-md:hidden"
                )}
              >
                {page.sections.map(([anchor, label]) => (
                  <li key={anchor}>
                    <Link
                      href={`${page.href}#${anchor}`}
                      className='block rounded-md px-3 py-1.5 text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
