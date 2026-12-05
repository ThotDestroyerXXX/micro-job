import { useId } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/lib/utils";

/** One boxed section of a page: a small title over its content. */
export function Panel({
  title,
  href,
  linkLabel = "View all",
  action,
  anchor,
  className,
  children,
}: Readonly<{
  title: string;
  /** Where the whole of this section lives */
  href?: string;
  linkLabel?: string;
  /** A button for the section as a whole */
  action?: React.ReactNode;
  /** So that a link can lead to this section */
  anchor?: string;
  className?: string;
  children: React.ReactNode;
}>) {
  const id = useId();
  return (
    <Card
      id={anchor}
      role='region'
      aria-labelledby={id}
      // Clear of the fixed navigation when a link scrolls here
      className={cn("scroll-mt-24 gap-0 bg-card p-0 shadow-none", className)}
    >
      <CardHeader className='flex items-center justify-between gap-3 border-b px-4 py-3 [.border-b]:pb-3'>
        <CardTitle className='text-base font-semibold'>
          <h2 id={id}>{title}</h2>
        </CardTitle>
        {action && (
          <CardAction className='self-center'>{action}</CardAction>
        )}
        {href && (
          <CardAction className='self-center'>
            <Button asChild variant='link' className='h-auto p-0'>
              {/* Several sections say "View all", so each says of what */}
              <Link
                href={href}
                aria-label={
                  linkLabel === "View all" ? `View all: ${title}` : undefined
                }
              >
                {linkLabel}
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      {children}
    </Card>
  );
}

/** What a section says when it has nothing to list. */
export function EmptyLine({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Empty className='gap-0 p-5 md:p-5'>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

export function Rows({ children }: Readonly<{ children: React.ReactNode }>) {
  return <ItemGroup className='divide-y'>{children}</ItemGroup>;
}

/**
 * A row with its own buttons. The wrapper carries the dividing line, which an
 * `Item`'s transparent border would hide. On a phone the buttons go underneath.
 */
export function ActionRow({
  title,
  detail,
  children,
}: Readonly<{
  title: string;
  detail?: string | null;
  children: React.ReactNode;
}>) {
  return (
    <div role='listitem' aria-label={title}>
      <Item size='sm' className='rounded-none'>
        <ItemContent className='min-w-48 max-sm:basis-full'>
          <ItemTitle className='block w-full break-words'>{title}</ItemTitle>
          {detail && (
            <ItemDescription className='text-wrap break-words'>
              {detail}
            </ItemDescription>
          )}
        </ItemContent>
        <ItemActions className='flex-wrap'>{children}</ItemActions>
      </Item>
    </div>
  );
}

/** A row that opens a page when clicked anywhere. */
export function LinkRow({
  href,
  children,
}: Readonly<{ href: string; children: React.ReactNode }>) {
  return (
    <div role='listitem'>
      <Item asChild size='sm' className='flex-nowrap items-start rounded-none'>
        <Link href={href}>{children}</Link>
      </Item>
    </div>
  );
}
