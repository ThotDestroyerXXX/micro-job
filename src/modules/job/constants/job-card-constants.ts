import { DollarSign, Users, Clock, CheckCircle } from "lucide-react";
import type { StatColor } from "./stat-colors";

export const JOB_STATS_CONFIG: {
  key: "pay_amount" | "applicationCount" | "pendingCount" | "acceptedCount";
  icon: typeof Users;
  colorClass: StatColor;
  label: string;
}[] = [
  {
    key: "pay_amount" as const,
    icon: DollarSign,
    colorClass: "green",
    label: "pay_type",
  },
  {
    key: "applicationCount" as const,
    icon: Users,
    colorClass: "blue",
    label: "Applications",
  },
  {
    key: "pendingCount" as const,
    icon: Clock,
    colorClass: "yellow",
    label: "Pending",
  },
  {
    key: "acceptedCount" as const,
    icon: CheckCircle,
    colorClass: "purple",
    label: "Accepted",
  },
];

export const EXPIRATION_WARNING_DAYS = 7;
