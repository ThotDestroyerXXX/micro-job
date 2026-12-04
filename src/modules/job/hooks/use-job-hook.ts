import { zodResolver } from "@hookform/resolvers/zod";
import {
  JobApplicationData,
  jobApplicationSchema,
  JobFormData,
  jobSchema,
} from "../config/job.config";
import { useForm } from "react-hook-form";
import {
  JOB_TYPES,
  LOCATION_TYPES,
  EXPERIENCE_LEVELS,
  PAYMENT_TYPES,
  PAYMENT_METHODS,
  JOB_CATEGORIES,
} from "@/db/enums";
import { useTRPC } from "@/trpc/client";
import type { AppRouter } from "@/trpc/routers/_app";
import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { addDays, startOfToday } from "date-fns";
import { toDateString } from "@/lib/dates";

export function useJobForm() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const form = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: "",
      category: JOB_CATEGORIES[0],
      job_type: JOB_TYPES[0],
      short_description: "",
      description: "",
      location_type: LOCATION_TYPES[0],
      address: "",
      start_date: startOfToday(),
      end_date: startOfToday(),
      schedule: [],
      required_skills: [],
      experience_level: EXPERIENCE_LEVELS[0],
      requirements: "",
      pay_amount: 0,
      pay_type: PAYMENT_TYPES[0],
      preferred_payment_method: PAYMENT_METHODS[0],
      workers_needed: 1,
      is_visible: true,
      // A week to apply, unless the employer chooses otherwise
      expires_at: addDays(startOfToday(), 7),
      is_active: true,
    },
  });

  const { mutateAsync } = useMutation(
    trpc.job.createJob.mutationOptions({
      onSuccess: async ({ jobId }) => {
        form.reset();
        await queryClient.invalidateQueries();
        toast.success("Job created successfully");
        router.push(`/job/${jobId}`);
      },
      onError: (error) => {
        console.error("Failed to create job:", error);
        toast.error("Failed to create job");
      },
    })
  );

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
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  /** Updates the job in every cached list page and in its detail view. */
  const setSaved = (jobId: string, next: (current: boolean) => boolean) => {
    queryClient.setQueriesData<InfiniteData<JobPage>>(
      trpc.job.getAll.infiniteQueryFilter(),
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
    queryClient.setQueryData(
      trpc.job.getOne.queryKey({ jobId }),
      (old) => old && { ...old, isSaved: next(old.isSaved) }
    );
    queryClient.setQueryData(trpc.job.getSaved.queryKey(), (old) =>
      old?.map((item) =>
        item.job.id === jobId ? { ...item, isSaved: next(item.isSaved) } : item
      )
    );
  };

  const { mutate, isPending } = useMutation(
    trpc.job.toogleSaveJob.mutationOptions({
      // Show the change at once; the server's answer settles it
      onMutate: async ({ jobId }) => {
        await Promise.all([
          queryClient.cancelQueries(trpc.job.getAll.pathFilter()),
          queryClient.cancelQueries(trpc.job.getOne.queryFilter({ jobId })),
        ]);
        setSaved(jobId, (current) => !current);
      },
      onSuccess: async ({ jobId, saved, message }) => {
        setSaved(jobId, () => saved);
        toast.success(message);
        // Unsaved jobs leave the saved list
        await queryClient.invalidateQueries(trpc.job.getSaved.queryFilter());
      },
      onError: async (error, { jobId }) => {
        console.error("Failed to save job:", error);
        toast.error("Failed to save job");
        await Promise.all([
          queryClient.invalidateQueries(trpc.job.getAll.pathFilter()),
          queryClient.invalidateQueries(trpc.job.getOne.queryFilter({ jobId })),
          queryClient.invalidateQueries(trpc.job.getSaved.queryFilter()),
        ]);
      },
    })
  );

  return { toggle: (jobId: string) => mutate({ jobId }), isPending };
}

export const useSubmitApplicationForm = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const form = useForm<JobApplicationData>({
    resolver: zodResolver(jobApplicationSchema),
    defaultValues: {
      coverLetter: "",
    },
  });

  const { mutateAsync } = useMutation(
    trpc.job.applyToJob.mutationOptions({
      onSuccess: async () => {
        form.reset();
        await queryClient.invalidateQueries();
        toast.success("Job application submitted successfully");
        router.push("/dashboard");
      },
      onError: async (error) => {
        console.error("Failed to apply to job:", error);
        toast.error("Failed to apply: " + error.message);
        // The job may have filled or closed since the page was loaded
        await queryClient.invalidateQueries(trpc.job.pathFilter());
      },
    })
  );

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
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { mutateAsync } = useMutation(
    trpc.job.updateApplicationStatus.mutationOptions({
      onSuccess: async (data) => {
        await queryClient.invalidateQueries();
        toast.success(data.message);
      },
      onError: async (error) => {
        console.error("Failed to update application status:", error);
        toast.error(error.message);
        await queryClient.invalidateQueries(trpc.job.pathFilter());
      },
    })
  );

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
