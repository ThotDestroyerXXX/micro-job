import { Badge } from "@/components/ui/badge";

/** Colour only where it says something: wanted, going well, or ended badly. */
const TONES = {
  plain: "",
  waiting: "border-amber-300 bg-amber-50 text-amber-900",
  good: "border-primary/40 bg-accent text-accent-foreground",
  bad: "text-destructive",
};

export type Tone = keyof typeof TONES;

export default function StatusBadge({
  tone = "plain",
  children,
}: Readonly<{ tone?: Tone; children: React.ReactNode }>) {
  return (
    <Badge variant='outline' className={TONES[tone]}>
      {children}
    </Badge>
  );
}
