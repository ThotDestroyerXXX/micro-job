"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search as SearchIcon } from "lucide-react";
import { jobSearchHref } from "@/modules/job/config/job-list.config";
import PlaceSearch from "@/modules/location/ui/place-search";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const NOWHERE = { place: "", latitude: null, longitude: null } as const;

/** The navbar's shortcut to the job search. */
export default function Search() {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [where, setWhere] = useState<{
    place: string;
    latitude: number | null;
    longitude: number | null;
  }>(NOWHERE);

  // These pages have the full search of their own
  if (pathname === "/" || pathname === "/job")
    return <div className='flex-1' />;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    router.push(jobSearchHref({ q, ...where }));
  };

  return (
    <form
      onSubmit={submit}
      role='search'
      className='flex flex-1 min-w-0 max-w-xl items-center gap-2'
    >
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder='Search jobs'
        aria-label='Search jobs'
        maxLength={100}
        className='min-w-0 flex-1'
      />
      <div className='hidden md:block flex-1'>
        <PlaceSearch
          value={where.place}
          placeholder='Where?'
          aria-label='Search near'
          onSelect={(place) =>
            setWhere(
              place
                ? {
                    place: place.area,
                    latitude: place.latitude,
                    longitude: place.longitude,
                  }
                : NOWHERE
            )
          }
        />
      </div>
      <Button
        type='submit'
        variant='outline'
        size='icon'
        className='size-10 shrink-0'
        aria-label='Search'
      >
        <SearchIcon />
      </Button>
    </form>
  );
}
