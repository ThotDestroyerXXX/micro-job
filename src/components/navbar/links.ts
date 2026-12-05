import {
  Briefcase,
  DollarSign,
  Heart,
  LayoutDashboard,
  Send,
  Settings,
  Shield,
  User,
} from "lucide-react";

/** The signed-in pages, offered in the account menu on every screen size. */
const ACCOUNT_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/job/manage-applications", label: "My jobs", icon: Briefcase },
  { href: "/applications", label: "My applications", icon: Send },
  { href: "/saved", label: "Saved jobs", icon: Heart },
  { href: "/earnings", label: "Earnings", icon: DollarSign },
  { href: "/profile/settings", label: "Settings", icon: Settings },
];

const ADMIN_LINK = { href: "/admin", label: "Moderation", icon: Shield };

export const accountLinks = (isAdmin: boolean) =>
  isAdmin ? [...ACCOUNT_LINKS, ADMIN_LINK] : ACCOUNT_LINKS;
