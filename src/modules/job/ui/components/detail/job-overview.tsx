"use client";
import { Separator } from "@/components/ui/separator";
import { TabsContent } from "@/components/ui/tabs";
import { Globe, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { formatDateShort } from "@/lib/utils";

export default function JobOverview({
  detailedDescription,
  expirationDate,
  isVisible,
}: Readonly<{
  detailedDescription: string | null;
  expirationDate: string | null;
  isVisible: boolean;
}>) {
  const [expanded, setExpanded] = useState(false);
  /** Whether the shortened text leaves anything out */
  const [isCut, setIsCut] = useState(false);
  const description = useRef<HTMLDivElement>(null);

  // Only the browser knows how many lines the text takes at this width
  useEffect(() => {
    const element = description.current;
    if (!element || expanded) return;
    const observer = new ResizeObserver(() =>
      setIsCut(element.scrollHeight > element.clientHeight + 1)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded, detailedDescription]);

  return (
    <TabsContent value='overview' className='space-y-6'>
      {/* Job Description */}
      <div>
        <h3 className='text-xl font-semibold text-gray-900 mb-4'>
          Detailed Description
        </h3>
        <div className='prose prose-gray max-w-none'>
          <div
            ref={description}
            className={`text-gray-700 leading-relaxed ${expanded ? "" : "line-clamp-3"}`}
          >
            {detailedDescription?.split("\n").map((paragraph, index) => (
              <p
                key={`${paragraph}-${index}`}
                className='mb-4 whitespace-pre-line break-all'
              >
                {paragraph}
              </p>
            ))}
          </div>
          {(isCut || expanded) && (
            <Button
              variant='ghost'
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
              className='text-blue-600 hover:text-blue-700 p-0 h-auto font-medium'
            >
              {expanded ? "Show less" : "Read more..."}
            </Button>
          )}
        </div>
      </div>

      <Separator />

      {/* Job Visibility Settings */}
      <div>
        <h3 className='text-xl font-semibold text-gray-900 mb-4'>
          Job Settings
        </h3>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
          <div className='flex items-center gap-3 p-4 bg-blue-50 rounded-lg'>
            <Globe className='h-6 w-6 text-blue-600' />
            <div>
              <div className='font-medium text-blue-900'>
                {isVisible ? "Public Posting" : "Private Posting"}
              </div>
              <div className='text-sm text-blue-700'>
                {isVisible
                  ? "Visible to all workers"
                  : "Hidden from the job list"}
              </div>
            </div>
          </div>
          <div className='flex items-center gap-3 p-4 bg-orange-50 rounded-lg'>
            <AlertCircle className='h-6 w-6 text-orange-600' />
            <div>
              <div className='font-medium text-orange-900'>Expires</div>
              <div className='text-sm text-orange-700'>
                {formatDateShort(expirationDate ?? "")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </TabsContent>
  );
}
