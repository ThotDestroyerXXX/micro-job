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

export function useToggleSaveJob() {
  const utils = trpc.useUtils();

  const { mutateAsync } = trpc.job.toogleSaveJob.useMutation({
    onMutate: async ({ jobId }) => {
      // Cancel any outgoing refetches for both queries
      await utils.job.getAll.cancel();
      await utils.job.getOne.cancel();

      // Snapshot the previous values
      const previousJobs = utils.job.getAll.getData();
      const previousJob = utils.job.getOne.getData({ jobId });

      // Optimistically update the getAll cache
      utils.job.getAll.setData(undefined, (old) => {
        if (!old) return old;

        return old.map((item) => {
          if (item.job.id === jobId) {
            return {
              ...item,
              isSaved: !item.isSaved, // Toggle the saved state
            };
          }
          return item;
        });
      });

      // Optimistically update the getOne cache
      utils.job.getOne.setData({ jobId }, (old) => {
        if (!old) return old;

        return {
          ...old,
          isSaved: !old.isSaved, // Toggle the saved state
        };
      });

      return { previousJobs, previousJob };
    },
    onSuccess: async (data) => {
      toast.success(data.message);
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousJobs) {
        utils.job.getAll.setData(undefined, context.previousJobs);
      }
      if (context?.previousJob) {
        utils.job.getOne.setData(
          { jobId: variables.jobId },
          context.previousJob
        );
      }
      console.error("Failed to save job:", error);
      toast.error("Failed to save job");
    },
    onSettled: () => {
      // Always refetch to ensure server state is in sync
      utils.job.invalidate();
    },
  });

  const toggleSaveJob = async (jobId: string) => {
    try {
      await mutateAsync({ jobId });
    } catch (error) {
      console.error("Error saving job:", error);
    }
  };

  return { toggleSaveJob };
}

// Alternative hook for when you know the specific jobId (useful for job detail pages)
export function useToggleSaveJobForDetail(jobId: string) {
  const utils = trpc.useUtils();

  const { mutateAsync, isPending } = trpc.job.toogleSaveJob.useMutation({
    onMutate: async () => {
      // Cancel any outgoing refetches for both queries
      await utils.job.getAll.cancel();
      await utils.job.getOne.cancel();

      // Snapshot the previous values
      const previousJobs = utils.job.getAll.getData();
      const previousJob = utils.job.getOne.getData({ jobId });

      // Optimistically update the getAll cache
      utils.job.getAll.setData(undefined, (old) => {
        if (!old) return old;

        return old.map((item) => {
          if (item.job.id === jobId) {
            return {
              ...item,
              isSaved: !item.isSaved,
            };
          }
          return item;
        });
      });

      // Optimistically update the getOne cache
      utils.job.getOne.setData({ jobId }, (old) => {
        if (!old) return old;

        return {
          ...old,
          isSaved: !old.isSaved,
        };
      });

      return { previousJobs, previousJob };
    },
    onSuccess: async (data) => {
      toast.success(data.message);
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousJobs) {
        utils.job.getAll.setData(undefined, context.previousJobs);
      }
      if (context?.previousJob) {
        utils.job.getOne.setData({ jobId }, context.previousJob);
      }
      console.error("Failed to save job:", error);
      toast.error("Failed to save job");
    },
    onSettled: () => {
      // Always refetch to ensure server state is in sync
      utils.job.invalidate();
    },
  });

  const toggle = async () => {
    if (!jobId) {
      console.error("JobId is required");
      return;
    }
    try {
      await mutateAsync({ jobId });
    } catch (error) {
      console.error("Error saving job:", error);
    }
  };

  return { toggle, isPending };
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
