"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DistanceUnit, RADIUS_OPTIONS } from "@/lib/geo";
import PlaceSearch from "@/modules/location/ui/place-search";
import { JobListFilters } from "../../config/job-list.config";

/** "What" and "where", with the distance to search within. */
export default function SearchBar({
  filters,
  unit,
  onUnitChange,
  onSearch,
  onOptionChange = onSearch,
}: Readonly<{
  filters: JobListFilters;
  unit: DistanceUnit;
  onUnitChange: (unit: DistanceUnit) => void;
  onSearch: (changes: Partial<JobListFilters>) => void;
  /** For the radius and remote options; they search at once unless given */
  onOptionChange?: (changes: Partial<JobListFilters>) => void;
}>) {
  const [q, setQ] = useState(filters.q);
  const [where, setWhere] = useState({
    place: filters.place,
    latitude: filters.latitude,
    longitude: filters.longitude,
  });
  const located = where.latitude !== null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // A new search picks the most useful order again
    onSearch({ q: q.trim(), ...where, sort: null });
  };

  return (
    <form
      onSubmit={submit}
      role='search'
      className='rounded-xl bg-white p-3 shadow-lg space-y-3'
    >
      <div className='flex flex-col gap-3 md:flex-row'>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder='What? e.g. gardening, tutoring'
          aria-label='What job are you looking for?'
          maxLength={100}
          className='bg-white md:flex-1'
        />
        <div className='md:flex-1'>
          <PlaceSearch
            value={where.place}
            placeholder='Where? City or neighbourhood'
            aria-label='Where?'
            onSelect={(place) =>
              setWhere({
                place: place?.area ?? "",
                latitude: place?.latitude ?? null,
                longitude: place?.longitude ?? null,
              })
            }
          />
        </div>
        <Button type='submit'>
          <Search className='h-4 w-4 mr-2' />
          Search
        </Button>
      </div>

      {located && (
        <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600'>
          <div className='flex items-center gap-2'>
            Within
            <Select
              value={String(filters.radius)}
              onValueChange={(value) =>
                onOptionChange({ radius: Number(value) })
              }
            >
              <SelectTrigger size='sm' aria-label='Search radius'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RADIUS_OPTIONS.map((radius) => (
                  <SelectItem key={radius} value={String(radius)}>
                    {radius} {unit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='flex overflow-hidden rounded-md border'>
            {(["km", "mi"] as const).map((option) => (
              <button
                key={option}
                type='button'
                aria-pressed={unit === option}
                onClick={() => onUnitChange(option)}
                className={`px-3 py-1 ${unit === option ? "bg-gray-900 text-white" : "bg-white"}`}
              >
                {option}
              </button>
            ))}
          </div>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              checked={filters.includeRemote}
              onChange={(e) =>
                onOptionChange({ includeRemote: e.target.checked })
              }
            />
            Include remote jobs
          </label>
        </div>
      )}
    </form>
  );
}
