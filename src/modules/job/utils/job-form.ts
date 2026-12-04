import { addDays, parseISO, startOfToday } from "date-fns";
import {
  EXPERIENCE_LEVELS,
  JOB_CATEGORIES,
  JOB_TYPES,
  LOCATION_TYPES,
  PAYMENT_METHODS,
  PAYMENT_TYPES,
} from "@/db/enums";
import { toDateString } from "@/lib/dates";
import type { JobFormData, JobUpdate } from "../config/job.config";
import type { getEditableJob } from "../server/manage";

export type EditableJob = Awaited<ReturnType<typeof getEditableJob>>;

export function emptyJobValues(): JobFormData {
  return {
    title: "",
    category: JOB_CATEGORIES[0],
    job_type: JOB_TYPES[0],
    short_description: "",
    description: "",
    location_type: LOCATION_TYPES[0],
    address: "",
    start_date: startOfToday(),
    end_date: startOfToday(),
    schedule: [] as unknown as JobFormData["schedule"],
    required_skills: [],
    experience_level: EXPERIENCE_LEVELS[0],
    requirements: "",
    pay_amount: 0,
    pay_type: PAYMENT_TYPES[0],
    preferred_payment_method: PAYMENT_METHODS[0],
    workers_needed: 1,
    is_visible: true,
    // A week to apply, unless the employer chooses otherwise
    expires_at: addDays(startOfToday(), 7),
    is_active: true,
    photos: [],
  };
}

const day = (value: string | null) =>
  value ? parseISO(value) : startOfToday();
const number = (value: string | null) =>
  value === null ? undefined : Number(value);

/** The form filled in with a saved job. */
export function jobToFormValues({ job, photos }: EditableJob): JobFormData {
  const empty = emptyJobValues();
  return {
    title: job.title ?? "",
    category: job.category ?? empty.category,
    job_type: job.job_type ?? empty.job_type,
    short_description: job.short_description ?? "",
    description: job.description ?? "",
    location_type: job.location_type ?? empty.location_type,
    address: job.address ?? "",
    area: job.area ?? undefined,
    latitude: number(job.latitude),
    longitude: number(job.longitude),
    start_date: day(job.start_date),
    end_date: day(job.end_date),
    schedule: (job.schedule ?? []).map((slot) => ({
      day: slot.day,
      start_time: String(slot.startTime).slice(0, 5),
      end_time: String(slot.endTime).slice(0, 5),
    })) as JobFormData["schedule"],
    required_skills: job.required_skills ?? [],
    experience_level: job.experience_level ?? empty.experience_level,
    requirements: job.requirements ?? "",
    pay_amount: Number(job.pay_amount ?? 0),
    pay_type: job.pay_type ?? empty.pay_type,
    preferred_payment_method:
      job.preferred_payment_method ?? empty.preferred_payment_method,
    workers_needed: job.workers_needed ?? 1,
    is_visible: job.is_visible ?? true,
    expires_at: day(job.expires_at),
    is_active: job.is_active ?? true,
    photos: photos.map((photo) => ({ key: photo.publicId, ...photo })),
  };
}

/** A copy to post again: everything but the dates. */
export function duplicateValues(source: EditableJob): JobFormData {
  const { start_date, end_date, expires_at, is_active } = emptyJobValues();
  return {
    ...jobToFormValues(source),
    start_date,
    end_date,
    expires_at,
    is_active,
  };
}

export function formTerms(
  values: JobFormData
): NonNullable<JobUpdate["terms"]> {
  return {
    job_type: values.job_type,
    location_type: values.location_type,
    address: values.address,
    area: values.area,
    latitude: values.latitude,
    longitude: values.longitude,
    schedule: values.schedule,
    pay_amount: values.pay_amount,
    pay_type: values.pay_type,
    preferred_payment_method: values.preferred_payment_method,
    start_date: toDateString(values.start_date),
    end_date: toDateString(values.end_date),
  };
}
