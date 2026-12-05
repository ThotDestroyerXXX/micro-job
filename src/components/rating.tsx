import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Five stars, filled up to the given value. */
export function Stars({
  value,
  className,
}: Readonly<{ value: number; className?: string }>) {
  return (
    <span
      role='img'
      aria-label={`${value} out of 5 stars`}
      className={cn("inline-flex gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden
          className={`h-4 w-4 ${star <= Math.round(value) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40"}`}
        />
      ))}
    </span>
  );
}

/** An average in one line, saying so when nobody has reviewed yet. */
export default function Rating({
  value,
  count,
}: Readonly<{ value: number | null; count?: number }>) {
  if (value === null) {
    return <span className='text-muted-foreground'>No reviews yet</span>;
  }
  return (
    <span className='inline-flex items-center gap-1'>
      <Star aria-hidden className='h-4 w-4 fill-yellow-400 text-yellow-400' />
      <span className='font-medium'>{value.toFixed(1)}</span>
      {count !== undefined && (
        <span className='text-muted-foreground'>
          ({count} review{count === 1 ? "" : "s"})
        </span>
      )}
    </span>
  );
}
