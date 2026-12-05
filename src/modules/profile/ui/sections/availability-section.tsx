"use client";
import { useId, useState } from "react";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import Loaded from "@/components/loaded";
import { Panel } from "@/components/panel";
import { Facts } from "@/components/section";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Day, DAYS } from "@/db/enums";
import { freeDays } from "@/modules/job/utils/availability";
import { useTRPC } from "@/trpc/client";
import { useRefreshThen } from "../../hooks/use-refresh-then";
import { EditButton, SaveCancel } from "../components/form-actions";

const WHEN_OFF =
  "When off, employers see it on your applications and profile, and no jobs are recommended to you. You can still apply.";

function AvailabilityForm({
  free,
  accepting,
  onDone,
}: Readonly<{ free: Day[]; accepting: boolean; onDone: () => void }>) {
  const id = useId();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isRefreshing, refreshThen } = useRefreshThen();
  const [days, setDays] = useState(free);
  const [isAccepting, setIsAccepting] = useState(accepting);
  const saveDay = useMutation(
    trpc.profile.updateUserAvailability.mutationOptions()
  );
  const saveAccepting = useMutation(
    trpc.profile.changeAccepting.mutationOptions()
  );

  const save = useMutation({
    mutationFn: async () => {
      // Only what changed: a day never touched stays unanswered
      const changed = DAYS.filter(
        (day) => days.includes(day) !== free.includes(day)
      );
      await Promise.all([
        ...changed.map((day) =>
          saveDay.mutateAsync({ dayOfWeek: day, isBusy: !days.includes(day) })
        ),
        isAccepting !== accepting &&
          saveAccepting.mutateAsync({ isAcceptingJobs: isAccepting }),
      ]);
    },
    onSuccess: async () => {
      toast.success("Availability updated successfully");
      await queryClient.invalidateQueries();
      refreshThen(onDone);
    },
    onError: async () => {
      toast.error("Failed to update availability");
      await queryClient.invalidateQueries();
    },
  });

  return (
    <div className='space-y-4 p-4 text-sm'>
      <fieldset className='space-y-2'>
        <legend className='mb-2 font-medium'>Days you are free</legend>
        <div className='grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4'>
          {DAYS.map((day) => (
            <div key={day} className='flex items-center gap-2'>
              <Checkbox
                id={`${id}-${day}`}
                checked={days.includes(day)}
                onCheckedChange={(checked) =>
                  setDays(
                    DAYS.filter((item) =>
                      item === day ? checked === true : days.includes(item)
                    )
                  )
                }
              />
              <Label htmlFor={`${id}-${day}`} className='font-normal'>
                {day}
              </Label>
            </div>
          ))}
        </div>
      </fieldset>
      <div className='flex items-center justify-between gap-4 border-t pt-4'>
        <div>
          <Label htmlFor={`${id}-accepting`}>Accepting new jobs</Label>
          <p id={`${id}-hint`} className='mt-1 text-muted-foreground'>
            {WHEN_OFF}
          </p>
        </div>
        <Switch
          id={`${id}-accepting`}
          aria-describedby={`${id}-hint`}
          checked={isAccepting}
          onCheckedChange={setIsAccepting}
        />
      </div>
      <SaveCancel
        isSaving={save.isPending || isRefreshing}
        onCancel={onDone}
        onSave={() => save.mutate()}
      />
    </div>
  );
}

function Availability({
  accepting,
  isEditing,
  onDone,
}: Readonly<{ accepting: boolean; isEditing: boolean; onDone: () => void }>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.profile.getUserAvailability.queryOptions()
  );
  // In the order of the week, however they were saved
  const marked = freeDays(data);
  const free = DAYS.filter((day) => marked.includes(day));

  if (isEditing) {
    return (
      <AvailabilityForm free={free} accepting={accepting} onDone={onDone} />
    );
  }
  return (
    <div className='p-4'>
      <Facts
        items={[
          ["Free days", free.length > 0 ? free.join(", ") : "None set"],
          [
            "Accepting new jobs",
            accepting
              ? "Yes"
              : "No. Employers see this, and no jobs are recommended to you.",
          ],
        ]}
      />
    </div>
  );
}

export default function AvailabilitySection({
  accepting,
}: Readonly<{ accepting: boolean }>) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Panel
      title='Availability'
      anchor='availability'
      action={
        !isEditing && (
          <EditButton of='availability' onClick={() => setIsEditing(true)} />
        )
      }
    >
      <Loaded>
        <Availability
          accepting={accepting}
          isEditing={isEditing}
          onDone={() => setIsEditing(false)}
        />
      </Loaded>
    </Panel>
  );
}
