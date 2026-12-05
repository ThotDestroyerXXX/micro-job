import { STACKED } from "@/components/stacked-table";
import {
  Table,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column {
  label: string;
  /** The width on a wide screen */
  className?: string;
  /** A column of buttons needs no visible heading */
  unnamed?: boolean;
}

/**
 * The frame of the moderation tables. Columns keep their width, so that long
 * text wraps; on a phone each row is a labelled stack.
 */
export default function AdminTable({
  label,
  columns,
  children,
}: Readonly<{
  label: string;
  columns: Column[];
  /** One or more `TableBody` */
  children: React.ReactNode;
}>) {
  return (
    <div className='rounded-md border bg-card'>
      <Table aria-label={label} className={cn(STACKED.table, "md:table-fixed")}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column.label}
                className={cn("px-3 whitespace-normal", column.className)}
              >
                <span className={cn(column.unnamed && "sr-only")}>
                  {column.label}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        {children}
      </Table>
    </div>
  );
}
