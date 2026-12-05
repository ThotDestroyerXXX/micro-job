"use client";
import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import { STACKED } from "@/components/stacked-table";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** Which rows are open. One may be open from the start, when linked to. */
export function useOpenRows(first?: string) {
  const [open, setOpen] = useState<string[]>(first ? [first] : []);
  return {
    isOpen: (id: string) => open.includes(id),
    toggle: (id: string) =>
      setOpen((current) =>
        current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id]
      ),
  };
}

/** A line of a table that opens to show everything and what can be done. */
export default function OpeningRow({
  label,
  title,
  cells,
  isOpen,
  onToggle,
  children,
}: Readonly<{
  /** Names the line and what it opens, together */
  label: string;
  /** The first cell, which is the button */
  title: string;
  /** The other cells, each with the name of its column */
  cells: [string, React.ReactNode][];
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}>) {
  const id = useId();
  return (
    // A body of its own, so that the line and its content stay one thing
    <TableBody
      aria-label={label}
      className={cn(STACKED.body, "border-b last:border-b-0")}
    >
      {/* The button is for keyboards; a pointer may press anywhere */}
      <TableRow onClick={onToggle} className={cn("cursor-pointer", STACKED.row)}>
        <TableCell className={cn(STACKED.lead, "px-3")}>
          <button
            type='button'
            aria-expanded={isOpen}
            aria-controls={isOpen ? id : undefined}
            className='-mx-1 flex max-w-full cursor-pointer items-center gap-1.5 rounded-sm px-1 py-1 text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring'
          >
            <ChevronRight
              aria-hidden
              className={cn(
                "size-4 shrink-0 text-muted-foreground",
                isOpen && "rotate-90"
              )}
            />
            <span className='min-w-0 break-words'>{title}</span>
          </button>
        </TableCell>
        {cells.map(([name, value]) => (
          <TableCell
            key={name}
            data-label={name}
            className={cn(STACKED.cell, "px-3 break-words whitespace-normal")}
          >
            <span className='min-w-0 max-md:text-right'>{value}</span>
          </TableCell>
        ))}
      </TableRow>
      {isOpen && (
        <TableRow id={id} className='hover:bg-transparent max-md:block'>
          <TableCell
            colSpan={cells.length + 1}
            className='border-t p-3 whitespace-normal max-md:block md:p-4'
          >
            {children}
          </TableCell>
        </TableRow>
      )}
    </TableBody>
  );
}
