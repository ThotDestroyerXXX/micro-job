import { useEffect, useState } from "react";
import type { FieldErrors, UseFormReturn } from "react-hook-form";
import type { JobFormData } from "../config/job.config";
import { firstStepWithError, JOB_STEPS, LAST_STEP } from "../utils/job-steps";

/** Where someone is in the steps of posting a job, and how they move. */
export function useJobSteps(
  form: UseFormReturn<JobFormData>,
  /** A form that is already filled in can be entered at any step */
  filled: boolean
) {
  const [current, setCurrent] = useState(0);
  const [reached, setReached] = useState(filled ? LAST_STEP : 0);
  /** Steps found wanting: their fields are checked again as they change */
  const [wanting, setWanting] = useState<ReadonlySet<number>>(new Set());

  const isWanting = wanting.has(current);
  useEffect(() => {
    if (!isWanting) return;
    const subscription = form.watch(() => {
      void form.trigger([...JOB_STEPS[current].fields]);
    });
    return () => subscription.unsubscribe();
  }, [isWanting, current, form]);

  const goTo = (step: number) => {
    setCurrent(step);
    setReached((furthest) => Math.max(furthest, step));
  };
  const markWanting = (step: number) =>
    setWanting((steps) => new Set(steps).add(step));

  /** Moves on, unless something on this step is wrong or missing. */
  const next = async () => {
    const fine = await form.trigger([...JOB_STEPS[current].fields], {
      shouldFocus: true,
    });
    if (!fine) return markWanting(current);
    goTo(Math.min(current + 1, LAST_STEP));
  };

  /** Goes to the earliest step that kept the job from being posted. */
  const showErrors = (errors: FieldErrors<JobFormData>) => {
    const step = firstStepWithError(Object.keys(errors));
    if (step === null) return;
    markWanting(step);
    goTo(step);
  };

  return { current, reached, goTo, next, showErrors };
}
