import { Briefcase, Heart, LayoutDashboard, User } from "lucide-react";

/** The signed-in pages, offered in the account menu on every screen size. */
export const ACCOUNT_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/job/manage-applications", label: "My jobs", icon: Briefcase },
  { href: "/saved", label: "Saved jobs", icon: Heart },
] as const;
