"use client";
import { useState } from "react";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatDateShort } from "@/lib/utils";
import { useApplicationActions } from "@/modules/application/hooks/use-application-actions";
import {
  DoneDialog,
  ReasonDialog,
  ReviewDialog,
} from "@/modules/application/ui/components/engagement-dialogs";
import { useTRPC } from "@/trpc/client";
import { Action, actionKey } from "../../utils/actions";
import { money } from "@/lib/money";
import { weekdayDate } from "../../utils/text";
import Loaded from "@/components/loaded";
import { ActionRow, EmptyLine, Panel, Rows } from "@/components/panel";

/** How many are shown before "Show all". */
const SHOWN = 5;

type Actions = ReturnType<typeof useApplicationActions>;

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** What one entry says, and how it is dealt with. */
function describe(action: Action, actions: Actions) {
  switch (action.kind) {
    case "confirm": {
      const { applicationId, other } = action;
      const worth = action.hours
        ? `${money(action.amount)} for ${action.hours} hours`
        : money(action.amount);
      return {
        title: `Confirm “${action.title}” as done`,
        detail: `${other} says it is done: ${worth}. Without an answer it stands on ${formatDateShort(action.standsAt)}.`,
        controls: (
          <>
            <Button
              size='sm'
              disabled={actions.isBusy}
              onClick={() => actions.confirm.mutate({ applicationId })}
            >
              Confirm Done
            </Button>
            <ReasonDialog
              applicationId={applicationId}
              actions={actions}
              kind='dispute'
              other={other}
            />
          </>
        ),
      };
    }
    case "applicants":
      return {
        title: `${plural(action.count, "new applicant")} for “${action.title}”`,
        detail: action.deadline
          ? `Applications close ${weekdayDate(action.deadline)}`
          : null,
        controls: (
          <Button asChild size='sm' variant='outline'>
            <Link href={`/job/manage-applications/${action.jobId}`}>
              See Applicants
            </Link>
          </Button>
        ),
      };
    case "message":
      return {
        title: `${plural(action.count, "unread message")} from ${action.other}`,
        detail: `${action.title} · ${action.preview}`,
        controls: (
          <Button asChild size='sm' variant='outline'>
            <Link href={`/messages/${action.applicationId}`}>Reply</Link>
          </Button>
        ),
      };
    case "finish":
      return {
        title: `Mark “${action.title}” as done`,
        detail: `Ended ${weekdayDate(action.endedOn)} · with ${action.other}`,
        controls: (
          <DoneDialog
            applicationId={action.applicationId}
            actions={actions}
            payType={action.payType}
            payAmount={action.payAmount}
          />
        ),
      };
    case "review":
      return {
        title: `Review ${action.other}`,
        detail: `${action.title} · reviewing closes ${formatDateShort(action.closesAt)}`,
        controls: (
          <ReviewDialog
            applicationId={action.applicationId}
            actions={actions}
            other={action.other}
          />
        ),
      };
    case "payment":
      return {
        title: `Were you paid for “${action.title}”?`,
        detail: `${money(action.amount)} from ${action.other} · completed ${formatDateShort(action.completedAt)}`,
        controls: (
          <Button
            size='sm'
            variant='outline'
            disabled={actions.isBusy}
            onClick={() =>
              actions.payment.mutate({
                applicationId: action.applicationId,
                received: true,
              })
            }
          >
            Mark Payment Received
          </Button>
        ),
      };
  }
}

function NeededList() {
  const trpc = useTRPC();
  const {
    data: { items },
  } = useSuspenseQuery(trpc.dashboard.needsAction.queryOptions());
  const actions = useApplicationActions();
  const [all, setAll] = useState(false);

  if (items.length === 0) {
    return <EmptyLine>Nothing needs you right now.</EmptyLine>;
  }

  return (
    <>
      <Rows>
        {(all ? items : items.slice(0, SHOWN)).map((action) => {
          const { title, detail, controls } = describe(action, actions);
          return (
            <ActionRow
              key={actionKey(action)}
              title={title}
              detail={detail}
            >
              {controls}
            </ActionRow>
          );
        })}
      </Rows>
      {items.length > SHOWN && (
        <Button
          variant='ghost'
          className='w-full rounded-t-none border-t'
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show fewer" : `Show all (${items.length})`}
        </Button>
      )}
    </>
  );
}

export default function NeedsActionSection() {
  return (
    <Panel title='Needs your action'>
      <Loaded rows={3}>
        <NeededList />
      </Loaded>
    </Panel>
  );
}
