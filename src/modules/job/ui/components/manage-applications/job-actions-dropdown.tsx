"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Edit,
  Eye,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useJobActions } from "../../../hooks/use-job-hook";

interface JobActionsDropdownProps {
  jobId: string;
  title: string | null;
  isActive: boolean;
  /** Somebody has been accepted, so the job can no longer be deleted */
  hasWorkers: boolean;
  pendingCount: number;
}

export default function JobActionsDropdown({
  jobId,
  title,
  isActive,
  hasWorkers,
  pendingCount,
}: Readonly<JobActionsDropdownProps>) {
  const { setOpen, deleteJob, isDeleting } = useJobActions();
  const [confirming, setConfirming] = useState(false);

  const confirmDelete = async () => {
    try {
      await deleteJob(jobId);
    } catch (error) {
      // Already reported; the dialog closes either way
      console.error("Failed to delete job:", error);
    }
    setConfirming(false);
  };

  const links = [
    { href: `/job/${jobId}`, label: "View Details", icon: Eye },
    {
      href: `/job/manage-applications/${jobId}`,
      label: "View Applicants",
      icon: Users,
    },
    { href: `/job/${jobId}/edit`, label: "Edit Job", icon: Edit },
    { href: `/job/create?from=${jobId}`, label: "Duplicate", icon: Copy },
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant='link'
            size='sm'
            className='p-2'
            aria-label='Job actions'
          >
            <MoreVertical className='h-4 w-4' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          {links.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={label} asChild>
              <Link href={href}>
                <Icon className='h-4 w-4 mr-2' />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onSelect={() => setOpen(jobId, !isActive)}>
            {isActive ? (
              <PauseCircle className='h-4 w-4 mr-2' />
            ) : (
              <PlayCircle className='h-4 w-4 mr-2' />
            )}
            {isActive ? "Close Applications" : "Reopen Applications"}
          </DropdownMenuItem>
          {!hasWorkers && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className='text-red-600 focus:text-red-600'
                onSelect={() => setConfirming(true)}
              >
                <Trash2 className='h-4 w-4 mr-2' />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className='break-words'>Delete this job?</DialogTitle>
            <DialogDescription className='break-words'>
              &ldquo;{title}&rdquo; disappears for everyone and cannot be
              brought back.
              {pendingCount > 0 &&
                ` ${pendingCount} pending application${pendingCount === 1 ? "" : "s"} will be closed and the applicant${pendingCount === 1 ? "" : "s"} told.`}
            </DialogDescription>
          </DialogHeader>
          <div className='flex justify-end gap-3'>
            <Button variant='outline' onClick={() => setConfirming(false)}>
              Keep Job
            </Button>
            <Button
              variant='destructive'
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Job"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
