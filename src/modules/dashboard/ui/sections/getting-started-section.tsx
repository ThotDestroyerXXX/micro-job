import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DashboardProfile } from "../../utils/profile";
import { ActionRow, Panel, Rows } from "../components/panel";

/** What a member with no work yet sees in place of empty lists. */
export default function GettingStarted({
  profile,
}: Readonly<{ profile: DashboardProfile }>) {
  const complete = profile.completion >= 100;
  const steps = [
    {
      title: "Complete your profile",
      detail: complete
        ? "Your profile is complete."
        : `Still missing: ${profile.missing.join(", ")}.`,
      href: "/profile",
      action: "Edit Profile",
      done: complete,
    },
    {
      title: "Find a job and apply",
      detail: "Search by what you can do and where you are.",
      href: "/job",
      action: "Browse Jobs",
    },
    {
      title: "Or get help with a task",
      detail: "Describe it, then choose who does it.",
      href: "/job/create",
      action: "Describe a Task",
    },
  ];

  return (
    <Panel title='Getting started'>
      <Rows>
        {steps.map((step) => (
          <ActionRow
            key={step.title}
            title={step.title}
            detail={step.detail}
          >
            {step.done ? (
              <span className='flex items-center gap-1 text-sm text-primary'>
                <Check className='size-4' />
                Done
              </span>
            ) : (
              <Button asChild size='sm' variant='outline'>
                <Link href={step.href}>{step.action}</Link>
              </Button>
            )}
          </ActionRow>
        ))}
      </Rows>
    </Panel>
  );
}
