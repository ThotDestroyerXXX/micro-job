"use client";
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

export default function FilterContent({
  selectedCategory,
  setSelectedCategory,
  selectedJobType,
  setSelectedJobType,
  selectedLocation,
  setSelectedLocation,
  payRange,
  setPayRange,
}: Readonly<{
  selectedCategory: string;
  setSelectedCategory: (value: string) => void;
  selectedJobType: string;
  setSelectedJobType: (value: string) => void;
  selectedLocation: string;
  setSelectedLocation: (value: string) => void;
  payRange: [number, number];
  setPayRange: (value: [number, number]) => void;
}>) {
  const clearFilters = () => {
    setSelectedCategory("All Categories");
    setSelectedJobType("All Types");
    setSelectedLocation("All Locations");
    setPayRange([0, PAY_FILTER_MAX]);
  };
  return (
    <div className='space-y-6'>
      <div>
        <h3 className='font-semibold mb-3'>Category</h3>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='All Categories'>All Categories</SelectItem>
            {JOB_CATEGORIES.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <h3 className='font-semibold mb-3'>Job Type</h3>
        <Select value={selectedJobType} onValueChange={setSelectedJobType}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='All Types'>All Types</SelectItem>
            {JOB_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <h3 className='font-semibold mb-3'>Location</h3>
        <Select value={selectedLocation} onValueChange={setSelectedLocation}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='All Locations'>All Locations</SelectItem>
            {LOCATION_TYPES.map((location) => (
              <SelectItem key={location} value={location}>
                {location}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <h3 className='font-semibold mb-3'>Pay Range</h3>
        <div className='px-2'>
          <Slider
            value={payRange}
            onValueChange={setPayRange}
            max={PAY_FILTER_MAX}
            min={0}
            step={10}
            className='mb-2'
          />
          <div className='flex justify-between text-sm text-muted-foreground'>
            <span>$ {payRange[0].toString()}</span>
            <span>
              $ {payRange[1].toString()}
              {payRange[1] >= PAY_FILTER_MAX && "+"}
            </span>
          </div>
        </div>
      </div>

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
