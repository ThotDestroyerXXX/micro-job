import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { JOB_STEPS } from "../../utils/job-steps";

/** Where the form is, and a way back to any step already seen. */
export default function FormSteps({
  current,
  reached,
  onChoose,
}: Readonly<{
  current: number;
  reached: number;
  onChoose: (step: number) => void;
}>) {
  return (
    <nav aria-label='Steps' className='space-y-2'>
      <p className='text-sm text-muted-foreground'>
        Step {current + 1} of {JOB_STEPS.length}
      </p>
      <ol className='flex flex-wrap gap-1'>
        {JOB_STEPS.map((step, index) => (
          <li key={step.title}>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              disabled={index > reached}
              aria-current={index === current ? "step" : undefined}
              onClick={() => onChoose(index)}
              className={cn(
                "border",
                index === current
                  ? "border-primary bg-accent text-accent-foreground"
                  : "bg-card"
              )}
            >
              {index < reached && index !== current ? (
                <Check />
              ) : (
                <span aria-hidden>{index + 1}.</span>
              )}
              {step.title}
            </Button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
