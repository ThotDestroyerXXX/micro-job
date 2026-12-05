"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The member's own text, shortened until asked for when it is long. */
export default function Description({
  text,
}: Readonly<{ text: string | null }>) {
  const [expanded, setExpanded] = useState(false);
  /** Whether the shortened text leaves anything out */
  const [isCut, setIsCut] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Only the browser knows how many lines the text takes at this width
  useEffect(() => {
    const element = box.current;
    if (!element || expanded) return;
    const observer = new ResizeObserver(() =>
      setIsCut(element.scrollHeight > element.clientHeight + 1)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded, text]);

  if (!text) {
    return <p className='text-sm text-muted-foreground'>No description.</p>;
  }

  return (
    <div className='space-y-2'>
      <div
        ref={box}
        className={cn("space-y-3 leading-relaxed", !expanded && "line-clamp-5")}
      >
        {text.split("\n").map((paragraph, index) => (
          <p
            key={`${paragraph}-${index}`}
            className='whitespace-pre-line break-words'
          >
            {paragraph}
          </p>
        ))}
      </div>
      {(isCut || expanded) && (
        <Button
          variant='link'
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className='h-auto p-0'
        >
          {expanded ? "Show less" : "Read more"}
        </Button>
      )}
    </div>
  );
}
