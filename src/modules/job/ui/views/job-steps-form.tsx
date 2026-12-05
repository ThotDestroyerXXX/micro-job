"use client";
import { useEffect, useRef } from "react";
import type { FieldErrors, UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import type { JobFormData } from "../../config/job.config";
import { useJobSteps } from "../../hooks/use-job-steps";
import { LAST_STEP } from "../../utils/job-steps";
import CancelButton from "../components/cancel-button";
import FormSteps from "../components/form-steps";
import BasicsGroup from "../sections/form/basics-group";
import PayGroup from "../sections/form/pay-group";
import PhotosGroup from "../sections/form/photos-group";
import PlaceTimeGroup from "../sections/form/place-time-group";
import SkillsGroup from "../sections/form/skills-group";
import VisibilityGroup from "../sections/form/visibility-group";

function StepFields({
  step,
  form,
}: Readonly<{ step: number; form: UseFormReturn<JobFormData> }>) {
  switch (step) {
    case 0:
      return <BasicsGroup form={form} locked={false} />;
    case 1:
      return <SkillsGroup form={form} />;
    case 2:
      return <PlaceTimeGroup form={form} locked={false} />;
    case 3:
      return (
        <>
          <PayGroup form={form} locked={false} />
          <VisibilityGroup form={form} />
        </>
      );
    default:
      return <PhotosGroup form={form} />;
  }
}

/** Posting a job, one step at a time. */
export default function JobStepsForm({
  form,
  onSubmit,
  onInvalid,
  isLoading,
  filled,
}: Readonly<{
  form: UseFormReturn<JobFormData>;
  onSubmit: (values: JobFormData) => Promise<void>;
  onInvalid: () => void;
  isLoading: boolean;
  /** Started from an existing job, so every step is open */
  filled: boolean;
}>) {
  const steps = useJobSteps(form, filled);
  const { current: step } = steps;
  const last = step === LAST_STEP;

  const fields = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    fields.current?.querySelector("h2")?.focus({ preventScroll: true });
  }, [step]);

  // The form is only sent from its last step; before that, Enter means Next
  const submit = (event: React.FormEvent) => {
    if (last) {
      return void form.handleSubmit(
        onSubmit,
        (errors: FieldErrors<JobFormData>) => {
          onInvalid();
          steps.showErrors(errors);
        }
      )(event);
    }
    event.preventDefault();
    void steps.next();
  };

  return (
    <>
      <FormSteps
        current={steps.current}
        reached={steps.reached}
        onChoose={steps.goTo}
      />
      <Form {...form}>
        <form noValidate onSubmit={submit} className='space-y-4'>
          <div ref={fields} className='divide-y rounded-md border bg-card'>
            <StepFields step={steps.current} form={form} />
          </div>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <CancelButton />
            <div className='flex gap-2'>
              {steps.current > 0 && (
                <Button
                  type='button'
                  variant='outline'
                  size='lg'
                  onClick={() => steps.goTo(steps.current - 1)}
                >
                  Back
                </Button>
              )}
              <Button
                // A new element, so that a press cannot carry over to it
                key={last ? "post" : "next"}
                type='submit'
                size='lg'
                disabled={isLoading}
                // The second click of a double click must not post the job
                onClick={(event) => {
                  if (event.detail > 1) event.preventDefault();
                }}
              >
                {!last ? "Next" : isLoading ? "Posting..." : "Post job"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </>
  );
}
