"use client";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { jobSortOptions } from "@/constant";
import {
  effectiveSort,
  hasPlace,
  JobListFilters,
  JobSort as SortOption,
} from "../../config/job-list.config";

export default function JobSort({
  filters,
  onSort,
}: Readonly<{
  filters: JobListFilters;
  onSort: (sort: SortOption) => void;
}>) {
  const current = effectiveSort(filters);
  const options = jobSortOptions.filter(
    (option) => option.value !== "relevance" || filters.q
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='outline' className='bg-white shadow-sm'>
          Sort by
          <ChevronDown className='h-4 w-4 ml-2' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-56' align='start'>
        <div className='space-y-2'>
          {options.map((option) => {
            const needsPlace = option.value === "nearest" && !hasPlace(filters);
            return (
              <Button
                key={option.value}
                variant={current === option.value ? "default" : "ghost"}
                className='w-full justify-start text-left p-3 h-auto'
                disabled={needsPlace}
                onClick={() => onSort(option.value)}
              >
                <div>
                  <div className='font-medium'>{option.label}</div>
                  <div className='text-xs'>
                    {needsPlace ? "Choose a place first" : option.desc}
                  </div>
                </div>
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
