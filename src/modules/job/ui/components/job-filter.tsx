"use client";
import { SlidersHorizontal } from "lucide-react";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import FilterContent, { FilterProps } from "./filter-content";

/** The filter column on wide screens. */
export default function JobFilter(props: Readonly<FilterProps>) {
  return (
    <div className='max-lg:hidden'>
      <div className='sticky top-24'>
        <Panel title='Filters'>
          <div className='p-4'>
            <FilterContent {...props} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** The same filters in a slide-up panel on phones and tablets. */
export function JobFilterSheet(props: Readonly<FilterProps>) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant='outline' className='lg:hidden'>
          <SlidersHorizontal />
          Filters
        </Button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>Filters</SheetTitle>
        <FilterContent {...props} />
      </SheetContent>
    </Sheet>
  );
}
