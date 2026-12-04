import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/trpc/client";

export function useAdminActions() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const settle = {
    onSuccess: async ({ message }: { message: string }) => {
      toast.success(message);
      await queryClient.invalidateQueries();
    },
    onError: async (error: { message: string }) => {
      toast.error(error.message);
      await queryClient.invalidateQueries();
    },
  };

  const closeReport = useMutation(
    trpc.admin.closeReport.mutationOptions(settle)
  );
  const hideJob = useMutation(trpc.admin.hideJob.mutationOptions(settle));
  const restoreJob = useMutation(trpc.admin.restoreJob.mutationOptions(settle));
  const banUser = useMutation(trpc.admin.banUser.mutationOptions(settle));
  const unbanUser = useMutation(trpc.admin.unbanUser.mutationOptions(settle));
  const removeReview = useMutation(
    trpc.admin.removeReview.mutationOptions(settle)
  );

  const decideAppeal = useMutation(
    trpc.admin.decideAppeal.mutationOptions(settle)
  );

  return {
    decideAppeal,
    closeReport,
    hideJob,
    restoreJob,
    banUser,
    unbanUser,
    removeReview,
    isBusy: [
      decideAppeal,
      closeReport,
      hideJob,
      restoreJob,
      banUser,
      unbanUser,
      removeReview,
    ].some((mutation) => mutation.isPending),
  };
}

export type AdminActions = ReturnType<typeof useAdminActions>;
