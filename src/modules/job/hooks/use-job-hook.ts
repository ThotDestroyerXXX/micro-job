import { zodResolver } from "@hookform/resolvers/zod";
import {
  JobApplicationData,
  jobApplicationSchema,
  JobFormData,
  jobSchema,
} from "../config/job.config";
import { useForm } from "react-hook-form";
import {
  experienceLevel,
  jobCategories,
  jobType,
  locationType,
  paymentType,
  preferredPaymentMethod,
} from "@/db/schema";
import { trpc } from "@/trpc/client";
import type { AppRouter } from "@/trpc/routers/_app";
import { InfiniteData, useQueryClient } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { addDays, startOfToday } from "date-fns";
import { toDateString } from "@/lib/dates";

export function useJobForm() {
  const utils = trpc.useUtils();
  const router = useRouter();
  const form = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: "",
      category: jobCategories.enumValues[0],
      job_type: jobType.enumValues[0],
      short_description: "",
      description: "",
      location_type: locationType.enumValues[0],
      address: "",
      start_date: startOfToday(),
      end_date: startOfToday(),
      schedule: [],
      required_skills: [],
      experience_level: experienceLevel.enumValues[0],
      requirements: "",
      pay_amount: 0,
      pay_type: paymentType.enumValues[0],
      preferred_payment_method: preferredPaymentMethod.enumValues[0],
      workers_needed: 1,
      is_visible: true,
      // A week to apply, unless the employer chooses otherwise
      expires_at: addDays(startOfToday(), 7),
      is_active: true,
    },
  });

  const { mutateAsync } = trpc.job.createJob.useMutation({
    onSuccess: async () => {
      form.reset();
      await utils.invalidate();
      toast.success("Job created successfully");
      router.push("/");
    },
    onError: (error) => {
      console.error("Failed to create job:", error);
      toast.error("Failed to create job");
    },
  });

  const onSubmit = async (values: JobFormData) => {
    try {
      await mutateAsync({
        ...values,
        start_date: toDateString(values.start_date),
        end_date: toDateString(values.end_date),
        expires_at: toDateString(values.expires_at),
        image: values.image?.name || "",
      });

      console.log("Job created successfully:", values);
    } catch (error) {
      console.error("Failed to create job:", error);
    }
  };

  const onInvalid = () => {
    toast.error("Please fix the highlighted fields");
  };

  return {
    form,
    onSubmit,
    onInvalid,
    isLoading: form.formState.isSubmitting,
  };
}

type JobPage = inferRouterOutputs<AppRouter>["job"]["getAll"];

export function useToggleSaveJob() {
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();

  /** Updates the job in every cached list page and in its detail view. */
  const setSaved = (jobId: string, next: (current: boolean) => boolean) => {
    queryClient.setQueriesData<InfiniteData<JobPage>>(
      { queryKey: getQueryKey(trpc.job.getAll) },
      (old) =>
        old && {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.job.id === jobId
                ? { ...item, isSaved: next(item.isSaved) }
                : item
            ),
          })),
        }
    );
    utils.job.getOne.setData(
      { jobId },
      (old) => old && { ...old, isSaved: next(old.isSaved) }
    );
  };

  const { mutate, isPending } = trpc.job.toogleSaveJob.useMutation({
    // Show the change at once; the server's answer settles it
    onMutate: async ({ jobId }) => {
      await Promise.all([
        utils.job.getAll.cancel(),
        utils.job.getOne.cancel({ jobId }),
      ]);
      setSaved(jobId, (current) => !current);
    },
    onSuccess: ({ jobId, saved, message }) => {
      setSaved(jobId, () => saved);
      toast.success(message);
    },
    onError: async (error, { jobId }) => {
      console.error("Failed to save job:", error);
      toast.error("Failed to save job");
      await Promise.all([
        utils.job.getAll.invalidate(),
        utils.job.getOne.invalidate({ jobId }),
      ]);
    },
  });

  return { toggle: (jobId: string) => mutate({ jobId }), isPending };
}

export const useSubmitApplicationForm = () => {
  const utils = trpc.useUtils();
  const router = useRouter();
  const form = useForm<JobApplicationData>({
    resolver: zodResolver(jobApplicationSchema),
    defaultValues: {
      coverLetter: "",
    },
  });

  const { mutateAsync } = trpc.job.applyToJob.useMutation({
    onSuccess: async () => {
      form.reset();
      await utils.invalidate();
      toast.success("Job application submitted successfully");
      router.push("/dashboard");
    },
    onError: async (error) => {
      console.error("Failed to apply to job:", error);
      toast.error("Failed to apply: " + error.message);
      // The job may have filled or closed since the page was loaded
      await utils.job.invalidate();
    },
  });

  const onSubmit = async (values: JobApplicationData, jobId: string) => {
    try {
      await mutateAsync({
        ...values,
        jobId,
      });

      console.log("Job applied successfully:", values);
    } catch (error) {
      console.error("Failed to apply to job:", error);
    }
  };

  return { form, onSubmit, isLoading: form.formState.isSubmitting };
};

export const useHandleApplicationStatusChange = () => {
  const utils = trpc.useUtils();

  const { mutateAsync } = trpc.job.updateApplicationStatus.useMutation({
    onSuccess: async (data) => {
      await utils.invalidate();
      toast.success(data.message);
    },
    onError: async (error) => {
      console.error("Failed to update application status:", error);
      toast.error(error.message);
      await utils.job.invalidate();
    },
  });

  const handleStatusChange = async (
    applicationId: string,
    newStatus: "accepted" | "rejected"
  ) => {
    try {
      await mutateAsync({ applicationId, newStatus });
    } catch (error) {
      console.error("Error updating application status:", error);
    }
  };

  return { handleStatusChange };
};
