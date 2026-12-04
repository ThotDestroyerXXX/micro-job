"use client";
import { useState } from "react";
import { useDebounce } from "use-debounce";
import { Input } from "@/components/ui/input";

export type ListFilter = "all" | "flagged";

/** The search and filter above the lists of members and jobs. */
export function useListControls() {
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<ListFilter>("all");
  const [q] = useDebounce(text.trim(), 300);
  return { text, setText, filter, setFilter, input: { q, filter } };
}

export default function ListControls({
  controls,
  label,
  flagged,
}: Readonly<{
  controls: ReturnType<typeof useListControls>;
  label: string;
  /** What the second choice of the filter shows */
  flagged: string;
}>) {
  return (
    <div className='flex flex-wrap gap-3'>
      <Input
        aria-label={label}
        placeholder={label}
        value={controls.text}
        maxLength={100}
        onChange={(event) => controls.setText(event.target.value)}
        className='min-w-0 flex-1 basis-56 bg-white'
      />
      <select
        aria-label='Show'
        value={controls.filter}
        onChange={(event) =>
          controls.setFilter(event.target.value as ListFilter)
        }
        className='h-9 rounded-md border bg-white px-2 text-sm'
      >
        <option value='all'>All</option>
        <option value='flagged'>{flagged}</option>
      </select>
    </div>
  );
}
