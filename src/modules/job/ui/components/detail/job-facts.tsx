"use client";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { pay } from "@/lib/money";
import { areaLabel, formatDateShort } from "@/lib/utils";
import LocationMap from "@/modules/location/ui/location-map";
import { WORKPLACE_LABELS } from "../../../utils/labels";
import Description from "./description";
import { Facts, Section } from "@/components/section";
import type { JobPageData } from "./types";

const hours = (slot: { startTime: unknown; endTime: unknown }) =>
  `${String(slot.startTime)} – ${String(slot.endTime)}`;

function When({ job }: Readonly<{ job: JobPageData["job"] }>) {
  const { start_date: start, end_date: end, schedule } = job;
  const recurring = job.job_type === "Recurring";
  const slot = schedule?.[0];
  const dates = !start
    ? "Not specified"
    : !end || end === start
      ? formatDateShort(start)
      : `${formatDateShort(start)} – ${formatDateShort(end)}`;

  return (
    <Section title='When'>
      <Facts
        items={[
          ["Dates", dates],
          !recurring &&
            !!slot?.startTime &&
            !!slot.endTime && ["Working hours", hours(slot)],
          recurring && [
            "Weekly schedule",
            <ul key='schedule'>
              {schedule?.map((item, index) => (
                <li key={`${item.day}-${index}`}>
                  {item.day}, {hours(item)}
                </li>
              ))}
            </ul>,
          ],
        ]}
      />
    </Section>
  );
}

function Where({ data }: Readonly<{ data: JobPageData }>) {
  const { job, exactLocation } = data;
  const remote = job.location_type === "remote";
  const latitude = exactLocation?.latitude ?? job.approxLatitude;
  const longitude = exactLocation?.longitude ?? job.approxLongitude;

  return (
    <Section title='Where'>
      <Facts
        items={[
          [
            "Workplace",
            job.location_type
              ? WORKPLACE_LABELS[job.location_type]
              : "Not specified",
          ],
          !remote && [
            exactLocation?.address ? "Address" : "Area",
            exactLocation?.address ?? areaLabel(job),
          ],
        ]}
      />
      {!remote && !exactLocation && (
        <p className='flex items-center gap-2 text-sm text-muted-foreground'>
          <Lock className='size-4 shrink-0' />
          The exact address is shared once you are accepted.
        </p>
      )}
      {!remote && latitude !== null && longitude !== null && (
        <LocationMap
          latitude={latitude}
          longitude={longitude}
          exact={exactLocation?.latitude != null}
        />
      )}
    </Section>
  );
}

/** The detail of a job, one headed part after another. */
export default function JobFacts({ data }: Readonly<{ data: JobPageData }>) {
  const { job } = data;
  const skills = job.required_skills ?? [];

  return (
    <>
      <Section title='About the job'>
        <Description text={job.description} />
      </Section>
      <When job={job} />
      <Where data={data} />
      <Section title='Requirements'>
        <Facts
          items={[
            ["Experience", job.experience_level ?? "Not specified"],
            [
              "Skills",
              skills.length > 0 ? (
                <ul key='skills' className='flex flex-wrap gap-1'>
                  {skills.map((skill) => (
                    <li key={skill} className='max-w-full'>
                      <Badge variant='outline' className='max-w-full truncate'>
                        {skill}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                "No particular skills"
              ),
            ],
            [
              "Other",
              <span key='other' className='whitespace-pre-line break-words'>
                {job.requirements || "Nothing else"}
              </span>,
            ],
          ]}
        />
      </Section>
      <Section title='Payment'>
        <Facts
          items={[
            ["Pay", pay(job.pay_amount, job.pay_type)],
            ["Type", job.pay_type ?? "Not specified"],
            ["Method", job.preferred_payment_method ?? "Not specified"],
            ["Workers needed", job.workers_needed ?? 1],
            ["Applications", data.applicationCount],
          ]}
        />
      </Section>
    </>
  );
}
