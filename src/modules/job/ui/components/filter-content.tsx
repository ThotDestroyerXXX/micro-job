"use client";
import { useState } from "react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { JOB_TYPES, LOCATION_TYPES, JOB_CATEGORIES } from "@/db/enums";
import { PAY_FILTER_MAX } from "@/constant";
import {
  DEFAULT_JOB_FILTERS,
  JobListFilters,
} from "../../config/job-list.config";

export interface FilterProps {
  filters: JobListFilters;
  onChange: (changes: Partial<JobListFilters>) => void;
}

const SELECTS = [
  {
    key: "category",
    label: "Category",
    all: DEFAULT_JOB_FILTERS.category,
    options: JOB_CATEGORIES,
  },
  {
    key: "jobType",
    label: "Job Type",
    all: DEFAULT_JOB_FILTERS.jobType,
    options: JOB_TYPES,
  },
  {
    key: "locationType",
    label: "Workplace",
    all: DEFAULT_JOB_FILTERS.locationType,
    options: LOCATION_TYPES,
  },
] as const;

function PayRange({ filters, onChange }: Readonly<FilterProps>) {
  // Follows the thumb while dragging; the search runs when it is released
  const [dragged, setDragged] = useState<[number, number] | null>(null);
  const [min, max] = dragged ?? filters.payRange;

  return (
    <div>
      <h3 className='font-semibold mb-3'>Pay Range</h3>
      <div className='px-2'>
        <Slider
          value={[min, max]}
          onValueChange={(value) => setDragged(value as [number, number])}
          onValueCommit={(value) => {
            setDragged(null);
            onChange({ payRange: value as [number, number] });
          }}
          max={PAY_FILTER_MAX}
          min={0}
          step={10}
          className='mb-2'
        />
        <div className='flex justify-between text-sm text-muted-foreground'>
          <span>$ {min}</span>
          <span>
            $ {max}
            {max >= PAY_FILTER_MAX && "+"}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function FilterContent({
  filters,
  onChange,
}: Readonly<FilterProps>) {
  const clearFilters = () =>
    onChange({
      category: DEFAULT_JOB_FILTERS.category,
      jobType: DEFAULT_JOB_FILTERS.jobType,
      locationType: DEFAULT_JOB_FILTERS.locationType,
      payRange: DEFAULT_JOB_FILTERS.payRange,
    });

  return (
    <div className='space-y-6'>
      {SELECTS.map((select) => (
        <div key={select.key}>
          <h3 className='font-semibold mb-3'>{select.label}</h3>
          <Select
            value={filters[select.key]}
            onValueChange={(value) => onChange({ [select.key]: value })}
          >
            <SelectTrigger className='w-full' aria-label={select.label}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={select.all}>{select.all}</SelectItem>
              {select.options.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}

      <PayRange filters={filters} onChange={onChange} />

      <Button
        onClick={clearFilters}
        variant='outline'
        className='w-full bg-transparent'
      >
        Clear All Filters
      </Button>
    </div>
  );
}
