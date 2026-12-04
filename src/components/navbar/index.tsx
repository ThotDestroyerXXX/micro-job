import Link from "next/link";
import { Button } from "../ui/button";
import { User } from "lucide-react";
import Search from "../search";
import { getSession } from "@/lib/session";
import ProfileDropdown from "./profile-dropdown";
import BottomNav from "./bottom-nav";
import NotificationBell from "@/modules/notification/ui/notification-bell";

export default async function Navbar() {
  const data = await getSession();
  const user = data?.user
    ? { name: data.user.name, image: data.user.image }
    : null;

  return (
    <>
      <header className='w-full p-4 bg-white shadow-md fixed top-0 left-0 right-0 z-50'>
        <div className='max-w-7xl w-full mx-auto flex items-center justify-between gap-3 sm:gap-4'>
          <Link href='/' className='font-baumans text-2xl shrink-0'>
            MicroJob
          </Link>
          <Search />
          {user && <NotificationBell />}
          <div className='max-sm:hidden shrink-0'>
            {user ? (
              <ProfileDropdown image={user.image} />
            ) : (
              <Button asChild size='lg'>
                <Link href='/login'>
                  <User className='size-5' />
                  Login
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <BottomNav user={user} />
    </>
  );
}
