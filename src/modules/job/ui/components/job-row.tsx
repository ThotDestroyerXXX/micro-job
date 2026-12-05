"use client";
import Image from "next/image";
import Link from "next/link";
import HeartSave from "@/components/heart-save";
import Rating from "@/components/rating";
import { Badge } from "@/components/ui/badge";
import type { PublicJob, PublicUser } from "@/db/selects";
import { DistanceUnit, formatDistance } from "@/lib/geo";
import { CategoryIcon } from "@/lib/job-categories";
import { pay } from "@/lib/money";
import { areaLabel, cn, formatDateShort } from "@/lib/utils";
import { photoUrl } from "@/modules/photo/config/photo.config";

/** How many skills a row names before it only counts them. */
const SKILLS = 4;

function workDays(start: string | null, end: string | null) {
  if (!start) return null;
  return !end || end === start
    ? formatDateShort(start)
    : `${formatDateShort(start)} – ${formatDateShort(end)}`;
}

/** The list the rows sit in. */
export function JobRows({
  label,
  className,
  children,
}: Readonly<{
  label: string;
  /** For a list inside a box of its own */
  className?: string;
  children: React.ReactNode;
}>) {
  return (
    <ul
      aria-label={label}
      className={cn("divide-y rounded-md border bg-card", className)}
    >
      {children}
    </ul>
  );
}

/**
 * One job in a list. The title is the link and stretches over the whole row;
 * the save button sits above it.
 */
export default function JobRow({
  job,
  employer,
  isSaved,
  distanceKm,
  unit = "km",
  note,
  highlighted = false,
  onPoint,
}: Readonly<{
  job: PublicJob;
  employer: PublicUser;
  isSaved: boolean;
  distanceKm?: number | null;
  unit?: DistanceUnit;
  /** Something about this job the reader must know, such as that it closed */
  note?: string;
  highlighted?: boolean;
  /** Told when the visitor points at the row, or leaves it */
  onPoint?: (jobId: string | null) => void;
}>) {
  const days = workDays(job.start_date, job.end_date);
  const skills = job.required_skills ?? [];

  return (
    <li
      data-job={job.id}
      onMouseEnter={() => onPoint?.(job.id)}
      onMouseLeave={() => onPoint?.(null)}
      onFocus={() => onPoint?.(job.id)}
      className={cn(
        "relative flex gap-3 p-3 first:rounded-t-md last:rounded-b-md hover:bg-accent/40 sm:gap-4 sm:p-4",
        highlighted && "bg-accent/60"
      )}
    >
      <div className='relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted sm:size-20'>
        {job.coverUrl ? (
          <Image
            unoptimized
            fill
            src={photoUrl(job.coverUrl, "card")}
            alt=''
            className='object-cover'
          />
        ) : (
          <CategoryIcon
            category={job.category}
            className='size-6 text-muted-foreground'
          />
        )}
      </div>

      <div className='min-w-0 flex-1 space-y-1 text-sm'>
        <div className='flex items-start justify-between gap-3'>
          <h3 className='line-clamp-2 min-w-0 text-base leading-snug font-semibold break-words'>
            <Link
              href={`/job/${job.id}`}
              className='outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset'
            >
              {job.title}
            </Link>
          </h3>
          <div className='flex shrink-0 items-center gap-1'>
            <p className='font-semibold tabular-nums'>
              {pay(job.pay_amount, job.pay_type)}
            </p>
            {/* Above the link that stretches over the row */}
            <div className='relative z-10 -my-1.5'>
              <HeartSave jobId={job.id} isSaved={isSaved} />
            </div>
          </div>
        </div>

        <p className='flex flex-wrap items-center gap-x-2 text-muted-foreground'>
          <span className='max-w-full truncate text-foreground'>
            {employer.name}
          </span>
          <Rating value={employer.employerRating} />
        </p>
        <p className='break-words text-muted-foreground'>
          {areaLabel(job)}
          {typeof distanceKm === "number" && (
            <span> · {formatDistance(distanceKm, unit)}</span>
          )}
        </p>
        {job.short_description && (
          <p className='line-clamp-1 break-all'>{job.short_description}</p>
        )}

        <div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground'>
          <span className='flex items-center gap-1'>
            <CategoryIcon category={job.category} className='size-3.5' />
            {job.category ?? "Other"}
          </span>
          {job.job_type && <span>{job.job_type}</span>}
          {days && <span>{days}</span>}
        </div>

        {(note || skills.length > 0) && (
          <ul className='flex flex-wrap items-center gap-1 pt-1'>
            {note && (
              <li>
                <Badge variant='secondary'>{note}</Badge>
              </li>
            )}
            {skills.slice(0, SKILLS).map((skill) => (
              <li key={skill} className='max-w-full'>
                <Badge variant='outline' className='max-w-full truncate'>
                  {skill}
                </Badge>
              </li>
            ))}
            {skills.length > SKILLS && (
              <li className='text-xs text-muted-foreground'>
                +{skills.length - SKILLS} more
              </li>
            )}
          </ul>
        )}
      </div>
    </li>
  );
}
