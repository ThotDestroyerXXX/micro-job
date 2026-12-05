import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search } from "lucide-react";
import SignOutButton from "../sign-out-button";
import Link from "next/link";
import UserAvatar from "../user-avatar";
import { accountLinks } from "./links";

export default function ProfileDropdown({
  image,
  isAdmin,
}: Readonly<{ image?: string | null; isAdmin: boolean }>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label='Account menu'
        className='block cursor-pointer rounded-full'
      >
        {/* A plain image: avatars may be hosted anywhere */}
        <UserAvatar image={image ?? null} alt='Profile' />
      </DropdownMenuTrigger>
      <DropdownMenuContent className='w-56' align='end'>
        <DropdownMenuLabel>My Account</DropdownMenuLabel>
        {accountLinks(isAdmin).map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <Link href={href}>
              <Icon />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem asChild>
          <Link href='/job'>
            <Search />
            Find work
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href='/job/create'>
            <Plus />
            Post a job
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <SignOutButton className='w-full' />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
