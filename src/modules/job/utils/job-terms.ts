/**
 * The terms of a job: what applicants agreed to, and what is locked once
 * someone has been accepted.
 */
interface ScheduleSlot {
  day: string;
  start_time: string;
  end_time: string;
}

export interface JobTerms {
  job_type: string | null;
  pay_amount: number;
  pay_type: string | null;
  preferred_payment_method: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule: ScheduleSlot[];
  location_type: string | null;
  address: string | null;
  area: string | null;
  latitude: number | null;
  longitude: number | null;
}

// Times may or may not carry seconds. Only a recurring job's weekdays are the
// employer's choice: otherwise the day follows from the dates
const slots = ({ job_type, schedule }: JobTerms) => {
  const recurring = job_type === "Recurring";
  return (recurring ? schedule : schedule.slice(0, 1))
    .map(
      (slot) =>
        `${recurring ? slot.day : ""} ${slot.start_time.slice(0, 5)}-${slot.end_time.slice(0, 5)}`
    )
    .sort()
    .join();
};

const PARTS: [string, (terms: JobTerms) => unknown][] = [
  [
    "pay",
    (t) => [t.pay_amount, t.pay_type, t.preferred_payment_method].join("|"),
  ],
  ["dates", (t) => [t.start_date, t.end_date].join("|")],
  ["schedule", (t) => [t.job_type, slots(t)].join("|")],
  [
    "location",
    (t) =>
      [
        t.location_type,
        t.address,
        t.area,
        // Stored with six decimals
        t.latitude?.toFixed(6),
        t.longitude?.toFixed(6),
      ].join("|"),
  ],
];

/** The names of the parts that differ, for telling applicants. */
export function changedTerms(before: JobTerms, after: JobTerms) {
  return PARTS.filter(([, read]) => read(before) !== read(after)).map(
    ([label]) => label
  );
}
