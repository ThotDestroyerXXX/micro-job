export type StatColor = "blue" | "green" | "yellow" | "purple" | "orange";

/** Class names are written out so that Tailwind generates them. */
export const STAT_COLORS: Record<
  StatColor,
  { tint: string; circle: string; icon: string; value: string; label: string }
> = {
  blue: {
    tint: "bg-blue-50",
    circle: "bg-blue-100",
    icon: "text-blue-600",
    value: "text-blue-900",
    label: "text-blue-700",
  },
  green: {
    tint: "bg-green-50",
    circle: "bg-green-100",
    icon: "text-green-600",
    value: "text-green-900",
    label: "text-green-700",
  },
  yellow: {
    tint: "bg-yellow-50",
    circle: "bg-yellow-100",
    icon: "text-yellow-600",
    value: "text-yellow-900",
    label: "text-yellow-700",
  },
  purple: {
    tint: "bg-purple-50",
    circle: "bg-purple-100",
    icon: "text-purple-600",
    value: "text-purple-900",
    label: "text-purple-700",
  },
  orange: {
    tint: "bg-orange-50",
    circle: "bg-orange-100",
    icon: "text-orange-600",
    value: "text-orange-900",
    label: "text-orange-700",
  },
};
