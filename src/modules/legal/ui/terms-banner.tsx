"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTRPC } from "@/trpc/client";
import { AGREEMENT, TERMS_VERSION } from "../config/legal";

/** Asks a member to agree to the version of the documents now in force. */
export default function TermsBanner() {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const accept = useMutation(
    trpc.account.acceptTerms.mutationOptions({
      onSuccess: async () => {
        toast.success("Thank you");
        await queryClient.invalidateQueries();
        router.refresh();
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );

  return (
    <section
      aria-label='Terms'
      className='mx-4 mt-2 flex flex-col items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between'
    >
      <p>
        Please agree to our{" "}
        <Link href='/terms' className='text-primary underline'>
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href='/privacy' className='text-primary underline'>
          Privacy Policy
        </Link>{" "}
        to post, apply, message or review. By pressing the button you confirm:{" "}
        {AGREEMENT}.
      </p>
      <Button
        size='sm'
        className='shrink-0'
        disabled={accept.isPending}
        onClick={() => accept.mutate({ version: TERMS_VERSION })}
      >
        I agree
      </Button>
    </section>
  );
}
