"use client";
import { authClient } from "@/lib/auth-client";
import { reloadAt } from "@/lib/full-reload";
import { Button } from "./ui/button";
import { LogOut } from "lucide-react";
import { VariantProps } from "class-variance-authority";
import { toast } from "sonner";

export default function SignOutButton({
  className,
  variant,
}: Readonly<{
  className?: string;
  variant?: VariantProps<typeof Button>["variant"];
}>) {
  const handleSignOut = async () => {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Failed to sign out");
      return;
    }
    reloadAt("/login");
  };

  return (
    <Button onClick={handleSignOut} className={className} variant={variant}>
      <LogOut />
      Sign Out
    </Button>
  );
}
