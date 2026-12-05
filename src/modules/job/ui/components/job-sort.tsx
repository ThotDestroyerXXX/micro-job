"use client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  // Relevance means nothing without words to be relevant to
  const options = jobSortOptions.filter(
    (option) => option.value !== "relevance" || filters.q
  );

  return (
    <Select
      value={effectiveSort(filters)}
      onValueChange={(value) => onSort(value as SortOption)}
    >
      <SelectTrigger className='w-36 bg-card' aria-label='Sort by'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align='end'>
        {options.map((option) => {
          const needsPlace = option.value === "nearest" && !hasPlace(filters);
          return (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={needsPlace}
            >
              {option.label}
              {needsPlace && " (choose a place)"}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
