"use client";
import { authClient } from "@/lib/auth-client";
import { reloadAt } from "@/lib/full-reload";
import { Button } from "./ui/button";
import { LogOut } from "lucide-react";
import type { ComponentProps, MouseEvent } from "react";
import { toast } from "sonner";

// Extra props are forwarded, so that a menu item can render this button
export default function SignOutButton({
  onClick,
  ...props
}: Readonly<ComponentProps<typeof Button>>) {
  const handleSignOut = async (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Failed to sign out");
      return;
    }
    reloadAt("/login");
  };

  return (
    <Button {...props} onClick={handleSignOut}>
      <LogOut />
      Sign out
    </Button>
  );
}
