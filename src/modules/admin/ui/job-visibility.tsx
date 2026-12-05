"use client";
import NoteAction from "./note-action";
import type { AdminActions } from "./use-admin-actions";

/** Keeping a job from the public, or letting it back. */
export default function JobVisibility({
  actions,
  jobId,
  hidden,
}: Readonly<{ actions: AdminActions; jobId: string; hidden: boolean }>) {
  return hidden ? (
    <NoteAction
      label='Restore job'
      title='Make this job public again?'
      description='The owner is told.'
      disabled={actions.isBusy}
      run={(note) => actions.restoreJob.mutateAsync({ jobId, note })}
    />
  ) : (
    <NoteAction
      label='Hide job'
      title='Hide this job from the public?'
      description='The owner sees your reason. Applications are kept, but nobody can be accepted until it is restored.'
      destructive
      disabled={actions.isBusy}
      run={(note) => actions.hideJob.mutateAsync({ jobId, note })}
    />
  );
}
