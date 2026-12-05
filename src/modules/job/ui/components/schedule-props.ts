import type {
  FieldArrayWithId,
  UseFieldArrayAppend,
  UseFormReturn,
} from "react-hook-form";
import type { JobFormData } from "../../config/job.config";

/** What both kinds of schedule editor are given. */
export interface ScheduleProps {
  form: UseFormReturn<JobFormData>;
  fields: FieldArrayWithId<JobFormData, "schedule", "id">[];
  append: UseFieldArrayAppend<JobFormData, "schedule">;
  remove: (index?: number | number[]) => void;
}
