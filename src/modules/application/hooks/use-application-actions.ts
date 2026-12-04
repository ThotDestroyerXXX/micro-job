import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/trpc/client";

/** Every change either side can make to an application. */
export function useApplicationActions() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  // Whatever happens, what is on screen is read again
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
  const router = trpc.application;

  const withdraw = useMutation(router.withdraw.mutationOptions(settle));
  const cancel = useMutation(router.cancel.mutationOptions(settle));
  const request = useMutation(router.requestCompletion.mutationOptions(settle));
  const confirm = useMutation(router.confirmCompletion.mutationOptions(settle));
  const dispute = useMutation(router.disputeCompletion.mutationOptions(settle));
  const review = useMutation(router.review.mutationOptions(settle));
  const payment = useMutation(
    router.setPaymentReceived.mutationOptions(settle)
  );

  return {
    withdraw,
    cancel,
    request,
    confirm,
    dispute,
    review,
    payment,
    isBusy: [withdraw, cancel, request, confirm, dispute, review, payment].some(
      (mutation) => mutation.isPending
    ),
  };
}
