import {
  Camera,
  ChefHat,
  GraduationCap,
  Keyboard,
  LucideIcon,
  LucideProps,
  Package,
  PawPrint,
  Shapes,
  SprayCan,
  Truck,
  Wrench,
} from "lucide-react";
import { createElement } from "react";
import type { JOB_CATEGORIES } from "@/db/enums";

type Category = (typeof JOB_CATEGORIES)[number];

/** One line icon per category, shown in the text's own colour. */
const ICONS: Record<Category, LucideIcon> = {
  "Delivery & Transportation": Truck,
  "Cleaning & Maintenance": SprayCan,
  "Tutoring & Education": GraduationCap,
  "Pet Care": PawPrint,
  "Moving & Packing": Package,
  "Data Entry & Admin": Keyboard,
  "Handyman & Repairs": Wrench,
  "Cooking & Catering": ChefHat,
  "Photography & Design": Camera,
  Other: Shapes,
};

export const CategoryIcon = ({
  category,
  ...props
}: LucideProps & { category: Category | null }) =>
  createElement(ICONS[category ?? "Other"], { "aria-hidden": true, ...props });
