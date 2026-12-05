"use client";
import NoteAction from "./note-action";
import type { AdminActions } from "./use-admin-actions";

/** Suspending an account, or lifting the suspension. */
export default function AccountActions({
  actions,
  userId,
  name,
  banned,
}: Readonly<{
  actions: AdminActions;
  userId: string;
  name: string;
  banned: boolean;
}>) {
  return banned ? (
    <NoteAction
      label='Lift suspension'
      title={`Let ${name} back in?`}
      description='They can sign in again and their jobs reappear. Closed applications and cancelled work stay as they are.'
      disabled={actions.isBusy}
      run={(note) => actions.unbanUser.mutateAsync({ userId, note })}
    />
  ) : (
    <NoteAction
      label='Suspend account'
      title={`Suspend ${name}?`}
      description='They are signed out, their jobs leave the site, pending applications close and accepted work is cancelled. Your reason is emailed to them with a link to appeal.'
      noteLabel='Reason (emailed to them)'
      destructive
      disabled={actions.isBusy}
      run={(note) => actions.banUser.mutateAsync({ userId, note })}
    />
  );
}
