"use client";
import Link from "next/link";
import { ArrowLeft, Check, X } from "lucide-react";
import Rating from "@/components/rating";
import StatusBadge from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/user-avatar";
import { formatDateShort, getExperienceLevel } from "@/lib/utils";
import EngagementPanel from "@/modules/application/ui/components/engagement-panel";
import { applicationState } from "@/modules/application/utils/status";
import ContactButtons from "@/modules/chat/ui/contact-buttons";
import { useHandleApplicationStatusChange } from "@/modules/job/hooks/use-job-hook";
import {
  availabilityFit,
  describeFit,
  freeDays,
  jobDays,
} from "@/modules/job/utils/availability";
import { Facts, Section } from "@/components/section";
import type { Applying, OwnJobData } from "./types";

/** States in which there is work between the two to look after. */
const ENGAGED = ["accepted", "completed", "cancelled"];

/** Everything about one applicant, and what the owner can do about them. */
export default function ApplicantDetail({
  item,
  job,
  onDecide,
  onBack,
}: Readonly<{
  item: Applying;
  job: OwnJobData["job"];
  /** Called before a decision, so that this applicant stays in view */
  onDecide: () => void;
  /** Back to the list, where only one of the two fits the screen */
  onBack: () => void;
}>) {
  const { user: person, application, engagement, contact } = item;
  const { handleStatusChange, isPending } = useHandleApplicationStatusChange();
  const state = applicationState(
    application.status,
    job.start_date,
    job.end_date,
    !!application.completion_requested_at
  );
  const fit = availabilityFit(jobDays(job), person.availability);
  const free = freeDays(person.availability);
  const skills = person.skills ?? [];

  const decide = (decision: "accepted" | "rejected") => {
    onDecide();
    void handleStatusChange(application.id, decision);
  };

  return (
    <article
      aria-label={person.name}
      className='min-w-0 divide-y rounded-md border bg-card'
    >
      <header className='space-y-3 p-4 sm:p-6'>
        <Button variant='ghost' size='sm' className='lg:hidden' onClick={onBack}>
          <ArrowLeft />
          All applicants
        </Button>
        <div className='flex items-start gap-3'>
          <UserAvatar image={person.image} alt='' className='size-12' />
          <div className='min-w-0 flex-1'>
            <h2 className='text-lg font-semibold break-words'>{person.name}</h2>
            <Rating value={person.rating} count={person.reviewCount} />
            {person.location && (
              <p className='text-sm break-words text-muted-foreground'>
                {person.location}
              </p>
            )}
          </div>
          <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
        </div>

        {/* Decisions are final, so only pending applications offer them */}
        {application.status === "applied" && (
          <div className='flex flex-wrap gap-2'>
            <Button disabled={isPending} onClick={() => decide("accepted")}>
              <Check />
              Accept
            </Button>
            <Button
              variant='outline'
              className='text-destructive'
              disabled={isPending}
              onClick={() => decide("rejected")}
            >
              <X />
              Reject
            </Button>
          </div>
        )}

        <div className='flex flex-wrap gap-2'>
          <ContactButtons applicationId={application.id} contact={contact} />
          <Button asChild size='sm' variant='outline'>
            <Link href={`/users/${person.id}`}>View profile</Link>
          </Button>
        </div>

        {ENGAGED.includes(engagement.status) && (
          <EngagementPanel
            engagement={engagement}
            payType={job.pay_type}
            payAmount={Number(job.pay_amount ?? 0)}
            other={person.name}
          />
        )}
      </header>

      <Section title='Their message'>
        <p className='text-sm break-words whitespace-pre-line'>
          {application.application_reason || "No message."}
        </p>
      </Section>

      <Section title='Background'>
        {person.isAcceptingJobs === false && (
          <StatusBadge tone='waiting'>Not taking new work</StatusBadge>
        )}
        <Facts
          items={[
            ["This job", describeFit(fit)],
            free.length > 0 && ["Free days", free.join(", ")],
            ["Experience", getExperienceLevel(skills)],
            [
              "Skills",
              skills.length > 0 ? (
                <ul key='skills' className='flex flex-wrap gap-1'>
                  {skills.map((skill) => (
                    <li key={skill.name} className='max-w-full'>
                      <Badge variant='outline' className='max-w-full truncate'>
                        {skill.name} · {skill.years}y
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                "None listed"
              ),
            ],
            ["Work completed", person.completedCount],
            ["Cancelled by them", person.cancelledCount],
            ["Applied", formatDateShort(application.applied_at ?? "")],
          ]}
        />
      </Section>

      {person.bio && (
        <Section title='About them'>
          <p className='text-sm break-words whitespace-pre-line'>
            {person.bio}
          </p>
        </Section>
      )}
    </article>
  );
}
