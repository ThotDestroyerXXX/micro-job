/** The steps of posting a job, and which fields each one holds. No React here. */
import type { JobFormData } from "../config/job.config";

type Field = keyof JobFormData;

export const JOB_STEPS: readonly { title: string; fields: readonly Field[] }[] =
  [
    {
      title: "Basics",
      fields: [
        "title",
        "category",
        "job_type",
        "workers_needed",
        "short_description",
        "description",
      ],
    },
    {
      title: "Skills",
      fields: ["required_skills", "experience_level", "requirements"],
    },
    {
      title: "When and where",
      fields: [
        "location_type",
        "area",
        "address",
        "latitude",
        "longitude",
        "start_date",
        "end_date",
        "schedule",
      ],
    },
    {
      title: "Pay and visibility",
      fields: [
        "pay_type",
        "pay_amount",
        "preferred_payment_method",
        "is_visible",
        "is_active",
        "expires_at",
      ],
    },
    { title: "Photos", fields: ["photos"] },
  ];

export const LAST_STEP = JOB_STEPS.length - 1;

/**
 * The first step holding one of these fields, which may name a part of a field,
 * such as "schedule.0.end_time". Null when none belongs to a step.
 */
export function firstStepWithError(fields: string[]) {
  const names = new Set(fields.map((field) => field.split(".")[0]));
  const index = JOB_STEPS.findIndex((step) =>
    step.fields.some((field) => names.has(field))
  );
  return index === -1 ? null : index;
}
