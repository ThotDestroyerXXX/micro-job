import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/trpc/client";

/** Blocking changes what many pages may show, so everything is read again. */
export function useBlock() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const settle = {
    onSuccess: async ({ message }: { message: string }) => {
      toast.success(message);
      await queryClient.invalidateQueries();
    },
    onError: (error: { message: string }) => {
      toast.error(error.message);
    },
  };
  const add = useMutation(trpc.block.add.mutationOptions(settle));
  const remove = useMutation(trpc.block.remove.mutationOptions(settle));

  return { add, remove, isBusy: add.isPending || remove.isPending };
}
