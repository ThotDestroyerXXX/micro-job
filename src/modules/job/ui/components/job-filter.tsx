"use client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Filter } from "lucide-react";
import FilterContent, { FilterProps } from "./filter-content";

/** The filter column on wide screens. */
export default function JobFilter(props: Readonly<FilterProps>) {
  return (
    <div className='hidden lg:block w-80 shrink-0'>
      <Card className='sticky top-24 shadow-lg border-0 bg-white/90 backdrop-blur-sm'>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-lg'>
            <Filter className='h-5 w-5 text-blue-600' />
            Refine Your Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FilterContent {...props} />
        </CardContent>
      </Card>
    </div>
  );
}

/** The same filters in a slide-up panel on phones and tablets. */
export function JobFilterSheet(props: Readonly<FilterProps>) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant='outline' className='bg-white shadow-sm lg:hidden'>
          <Filter className='h-4 w-4 mr-2' />
          Filters
        </Button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle>Refine your search</SheetTitle>
        <FilterContent {...props} />
      </SheetContent>
    </Sheet>
  );
}
