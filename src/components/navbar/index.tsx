import Link from "next/link";
import { Button } from "../ui/button";
import Search from "../search";
import { getSession } from "@/lib/session";
import NavLinks from "./nav-links";
import ProfileDropdown from "./profile-dropdown";
import BottomNav from "./bottom-nav";
import MessagesLink from "@/modules/chat/ui/messages-link";
import NotificationBell from "@/modules/notification/ui/notification-bell";

export default async function Navbar() {
  const data = await getSession();
  const user = data?.user
    ? {
        name: data.user.name,
        image: data.user.image,
        isAdmin: data.user.role === "admin",
      }
    : null;

  return (
    <>
      <header className='fixed inset-x-0 top-0 z-50 border-b bg-white'>
        <div className='mx-auto flex h-18 w-full max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 [body:has([data-wide])_&]:max-w-[100rem]'>
          <Link href='/' className='font-baumans shrink-0 text-2xl'>
            MicroJob
          </Link>
          <NavLinks signedIn={!!user} />
          <Search />
          <div className='ml-auto flex shrink-0 items-center gap-1 sm:gap-2'>
            {user && (
              <>
                <MessagesLink />
                <NotificationBell />
              </>
            )}
            <div className='max-sm:hidden'>
              {user ? (
                <ProfileDropdown image={user.image} isAdmin={user.isAdmin} />
              ) : (
                <Button asChild>
                  <Link href='/login'>Log in</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>
      <BottomNav user={user} />
    </>
  );
}
