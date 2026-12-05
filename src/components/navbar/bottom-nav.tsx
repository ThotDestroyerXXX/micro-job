"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  MessageCircle,
  PlusCircle,
  Search,
  User,
} from "lucide-react";
import UnreadBadge from "@/modules/chat/ui/unread-badge";
import { useUnreadMessages } from "@/modules/chat/ui/use-unread-messages";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import SignOutButton from "../sign-out-button";
import UserAvatar from "../user-avatar";
import { accountLinks } from "./links";

/** A member's first tab is their dashboard; a guest's is the front page. */
const HOME = { href: "/", label: "Home", icon: Home };
const DASHBOARD = {
  href: "/dashboard",
  label: "Dashboard",
  icon: LayoutDashboard,
};

const TABS = [
  { href: "/job", label: "Jobs", icon: Search },
  { href: "/job/create", label: "Post", icon: PlusCircle },
  { href: "/messages", label: "Messages", icon: MessageCircle },
];

const tabStyle = (active: boolean) =>
  cn(
    "flex flex-1 flex-col items-center gap-1 py-2 text-xs",
    active ? "text-primary font-semibold" : "text-muted-foreground"
  );

/** The phone's main navigation, fixed to the bottom of the screen. */
export default function BottomNav({
  user,
}: Readonly<{
  user: { name: string; image?: string | null; isAdmin: boolean } | null;
}>) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const unread = useUnreadMessages(!!user);
  // The dashboard has a tab of its own
  const links = accountLinks(!!user?.isAdmin).filter(
    (link) => link.href !== DASHBOARD.href
  );
  const inAccount = links.some((link) => pathname.startsWith(link.href));

  return (
    <nav
      aria-label='Main'
      className='sm:hidden fixed inset-x-0 bottom-0 z-40 flex border-t bg-white pb-[env(safe-area-inset-bottom)]'
    >
      {[user ? DASHBOARD : HOME, ...TABS].map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={tabStyle(pathname === href)}
        >
          <span className='relative'>
            <Icon className='h-5 w-5' />
            {href === "/messages" && <UnreadBadge count={unread} />}
          </span>
          {label}
        </Link>
      ))}
      {user ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className={tabStyle(inAccount)}>
            <User className='h-5 w-5' />
            Account
          </SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <SheetTitle className='flex items-center gap-3'>
              <UserAvatar image={user.image ?? null} alt='' />
              <span className='truncate'>{user.name}</span>
            </SheetTitle>
            <ul className='divide-y border-y'>
              {links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    className='flex items-center gap-3 py-3'
                  >
                    <Icon className='h-5 w-5 text-muted-foreground' />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <SignOutButton className='w-full' variant='outline' />
          </SheetContent>
        </Sheet>
      ) : (
        <Link href='/login' className={tabStyle(false)}>
          <User className='h-5 w-5' />
          Log in
        </Link>
      )}
    </nav>
  );
}
