"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { MY_LEVELS } from "../../utils/availability";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { JOB_TYPES, LOCATION_TYPES, JOB_CATEGORIES } from "@/db/enums";
import { PAY_FILTER_MAX } from "@/constant";
import {
  DEFAULT_JOB_FILTERS,
  JobListFilters,
} from "../../config/job-list.config";
import { WORKPLACE_LABELS } from "../../utils/labels";

/** Whether the visitor can filter by the days they are free. */
export type AvailabilityState = "guest" | "unset" | "set";

export interface FilterProps {
  filters: JobListFilters;
  onChange: (changes: Partial<JobListFilters>) => void;
  availability: AvailabilityState;
}

const SELECTS = [
  {
    key: "category",
    label: "Category",
    all: DEFAULT_JOB_FILTERS.category,
    allLabel: "All categories",
    options: JOB_CATEGORIES,
  },
  {
    key: "jobType",
    label: "Job type",
    all: DEFAULT_JOB_FILTERS.jobType,
    allLabel: "All types",
    options: JOB_TYPES,
  },
  {
    key: "locationType",
    label: "Workplace",
    all: DEFAULT_JOB_FILTERS.locationType,
    allLabel: "All workplaces",
    options: LOCATION_TYPES,
  },
  {
    key: "level",
    label: "Your experience",
    all: DEFAULT_JOB_FILTERS.level,
    allLabel: "Any experience",
    options: MY_LEVELS,
  },
] as const;

const optionLabel = (value: string) =>
  (WORKPLACE_LABELS as Record<string, string>)[value] ?? value;

type ChangeProps = Pick<FilterProps, "filters" | "onChange">;

function PayRange({ filters, onChange }: Readonly<ChangeProps>) {
  // Follows the thumb while dragging; the search runs when it is released
  const [dragged, setDragged] = useState<[number, number] | null>(null);
  const [min, max] = dragged ?? filters.payRange;

  return (
    <fieldset className='space-y-2'>
      <legend className='mb-2 text-sm font-medium'>Pay</legend>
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
        className='px-1'
      />
      <p className='flex justify-between text-sm text-muted-foreground tabular-nums'>
        <span>${min}</span>
        <span>
          ${max}
          {max >= PAY_FILTER_MAX && "+"}
        </span>
      </p>
    </fieldset>
  );
}

export default function FilterContent({
  filters,
  onChange,
  availability,
}: Readonly<FilterProps>) {
  const fitsId = useId();
  const clearFilters = () =>
    onChange({
      category: DEFAULT_JOB_FILTERS.category,
      jobType: DEFAULT_JOB_FILTERS.jobType,
      locationType: DEFAULT_JOB_FILTERS.locationType,
      level: DEFAULT_JOB_FILTERS.level,
      fitsMe: false,
      payRange: DEFAULT_JOB_FILTERS.payRange,
    });

  return (
    <div className='space-y-5'>
      {SELECTS.map((select) => (
        <div key={select.key} className='space-y-2'>
          <p className='text-sm font-medium' aria-hidden>
            {select.label}
          </p>
          <Select
            value={filters[select.key]}
            onValueChange={(value) => onChange({ [select.key]: value })}
          >
            <SelectTrigger className='w-full' aria-label={select.label}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={select.all}>{select.allLabel}</SelectItem>
              {select.options.map((option) => (
                <SelectItem key={option} value={option}>
                  {optionLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}

      <PayRange filters={filters} onChange={onChange} />

      {availability === "set" && (
        <div className='flex items-center gap-2'>
          <Checkbox
            id={fitsId}
            checked={filters.fitsMe}
            onCheckedChange={(checked) =>
              onChange({ fitsMe: checked === true })
            }
          />
          <Label htmlFor={fitsId} className='font-normal'>
            Fits my availability
          </Label>
        </div>
      )}
      {availability === "unset" && (
        <p className='text-sm text-muted-foreground'>
          <Link href='/profile#availability' className='text-primary underline'>
            Set your free days
          </Link>{" "}
          to see only jobs that fit them.
        </p>
      )}

      <Button onClick={clearFilters} variant='outline' className='w-full'>
        Clear filters
      </Button>
    </div>
  );
}
