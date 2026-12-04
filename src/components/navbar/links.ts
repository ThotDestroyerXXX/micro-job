import {
  Briefcase,
  DollarSign,
  Heart,
  LayoutDashboard,
  Send,
  User,
} from "lucide-react";

/** The signed-in pages, offered in the account menu on every screen size. */
export const ACCOUNT_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/job/manage-applications", label: "My jobs", icon: Briefcase },
  { href: "/applications", label: "My applications", icon: Send },
  { href: "/saved", label: "Saved jobs", icon: Heart },
  { href: "/earnings", label: "Earnings", icon: DollarSign },
] as const;
