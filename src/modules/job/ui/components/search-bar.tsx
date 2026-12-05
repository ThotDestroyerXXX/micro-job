"use client";
import { useId, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
  const remoteId = useId();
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
      className='space-y-3 rounded-md border bg-card p-3'
    >
      <div className='flex flex-col gap-2 md:flex-row'>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder='What? For example gardening or tutoring'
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
        <Button type='submit' size='lg'>
          <Search />
          Search
        </Button>
      </div>

      {located && (
        <div className='flex flex-wrap items-center gap-x-5 gap-y-2 text-sm'>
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
            <ToggleGroup
              type='single'
              variant='outline'
              size='sm'
              value={unit}
              // Pressing the chosen one again would otherwise choose neither
              onValueChange={(value) =>
                value && onUnitChange(value as DistanceUnit)
              }
              aria-label='Distance unit'
            >
              <ToggleGroupItem value='km'>km</ToggleGroupItem>
              <ToggleGroupItem value='mi'>mi</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className='flex items-center gap-2'>
            <Checkbox
              id={remoteId}
              checked={filters.includeRemote}
              onCheckedChange={(checked) =>
                onOptionChange({ includeRemote: checked === true })
              }
            />
            <Label htmlFor={remoteId} className='font-normal'>
              Include remote jobs
            </Label>
          </div>
        </div>
      )}
    </form>
  );
}
