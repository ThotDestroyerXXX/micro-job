"use client";
import { useId, useState } from "react";
import { useDebounce } from "use-debounce";
import { useMutation, useQuery } from "@tanstack/react-query";
import { LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Place } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { useCurrentLocation } from "../hooks/use-current-location";

const MIN_CHARACTERS = 3;

interface PlaceSearchProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "onSelect"
> {
  /** The text of the currently chosen place */
  value: string;
  /** Called with a chosen place, or null when the text is cleared */
  onSelect: (place: Place | null) => void;
  /** Keep the device's exact position instead of rounding it */
  exact?: boolean;
}

/** An address box with suggestions and a "use my location" button. */
export default function PlaceSearch({
  value,
  onSelect,
  exact = false,
  className,
  onBlur,
  ...inputProps
}: Readonly<PlaceSearchProps>) {
  const trpc = useTRPC();
  const listId = useId();
  // Null while the box simply shows the chosen place
  const [draft, setDraft] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [typed] = useDebounce(draft?.trim() ?? "", 350);
  const isSearching = draft !== null && typed.length >= MIN_CHARACTERS;

  const suggestions = useQuery(
    trpc.location.search.queryOptions(
      { text: typed },
      { enabled: isSearching, staleTime: 5 * 60 * 1000, retry: false }
    )
  );
  const places = isSearching ? (suggestions.data?.places ?? []) : [];

  const { locate, isLocating } = useCurrentLocation({ exact });
  const reverse = useMutation(trpc.location.reverse.mutationOptions());

  const choose = (place: Place | null) => {
    onSelect(place);
    setDraft(null);
    setActive(0);
  };

  const fillFromDevice = async () => {
    try {
      const position = await locate();
      const result = await reverse.mutateAsync(position);
      const [place] = result.places;
      if (place) {
        choose({ ...place, ...position });
      } else {
        toast.error("Could not name your location. Please type an address.");
      }
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const message = suggestions.error
    ? suggestions.error.message
    : suggestions.data && !suggestions.data.available
      ? "Address suggestions are unavailable right now."
      : suggestions.data && places.length === 0
        ? "No matching places."
        : suggestions.isFetching
          ? "Searching..."
          : null;

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isSearching) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + places.length) % (places.length || 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (places[active]) choose(places[active]);
    } else if (event.key === "Escape") {
      setDraft(null);
    }
  };

  return (
    <div className='relative w-full'>
      <div className='flex gap-2'>
        <Input
          {...inputProps}
          className={cn("bg-white", className)}
          role='combobox'
          aria-expanded={isSearching}
          aria-controls={listId}
          aria-autocomplete='list'
          autoComplete='off'
          value={draft ?? value}
          onChange={(event) => {
            setDraft(event.target.value);
            setActive(0);
            if (!event.target.value) onSelect(null);
          }}
          onKeyDown={handleKeyDown}
          onBlur={(event) => {
            // Typed text that matched nothing is not a place
            setDraft(null);
            onBlur?.(event);
          }}
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          className='size-10 shrink-0 bg-white'
          aria-label='Use my location'
          title='Use my location'
          disabled={isLocating || reverse.isPending}
          onClick={fillFromDevice}
        >
          <LocateFixed className='h-4 w-4 text-muted-foreground' />
        </Button>
      </div>

      {isSearching && (
        <div
          className='absolute z-40 mt-1 w-full overflow-hidden rounded-md border bg-popover shadow-md'
          // Keeps focus in the box while a suggestion is being clicked
          onMouseDown={(event) => event.preventDefault()}
        >
          <ul id={listId} role='listbox' className='max-h-64 overflow-auto'>
            {places.map((place, index) => (
              <li
                key={`${place.label}-${index}`}
                role='option'
                aria-selected={index === active}
                className={cn(
                  "flex cursor-pointer gap-2 px-3 py-2 text-sm",
                  index === active && "bg-accent"
                )}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(place)}
              >
                <MapPin className='mt-0.5 h-4 w-4 shrink-0 text-muted-foreground' />
                <span>{place.label}</span>
              </li>
            ))}
          </ul>
          {message && (
            <p className='px-3 py-2 text-sm text-muted-foreground'>{message}</p>
          )}
          <p className='border-t px-3 py-1 text-[11px] text-muted-foreground'>
            Powered by{" "}
            <a
              href='https://www.geoapify.com/'
              target='_blank'
              rel='noreferrer'
              className='underline'
            >
              Geoapify
            </a>{" "}
            ·{" "}
            <a
              href='https://www.openstreetmap.org/copyright'
              target='_blank'
              rel='noreferrer'
              className='underline'
            >
              © OpenStreetMap contributors
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
