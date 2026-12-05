import { zodResolver } from "@hookform/resolvers/zod";
import {
  JobApplicationData,
  jobApplicationSchema,
  jobEditSchema,
  JobFormData,
  jobSchema,
  PhotoDraft,
} from "../config/job.config";
import { Resolver, useForm } from "react-hook-form";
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
import { toDateString } from "@/lib/dates";
import type { PhotoRef } from "@/modules/photo/config/photo.config";
import { usePhotoUpload } from "@/modules/photo/lib/use-photo-upload";
import {
  EditableJob,
  emptyJobValues,
  formTerms,
  jobToFormValues,
} from "../utils/job-form";

/** Uploads the new files and lists every photo of the job, cover first. */
function usePhotoRefs() {
  const upload = usePhotoUpload();

  return async (drafts: PhotoDraft[]) => {
    const refs: PhotoRef[] = [];
    for (const draft of drafts) {
      if (!draft.file) {
        refs.push({ publicId: draft.publicId! });
        continue;
      }
      // Remembered, so that a second attempt does not upload it again
      draft.uploaded ??= await upload(draft.file, "job");
      refs.push(draft.uploaded);
    }
    return refs;
  };
}

/** The fields shared by posting and editing, as the API wants them. */
function formDetails(values: JobFormData, photos: PhotoRef[]) {
  return {
    title: values.title,
    category: values.category,
    short_description: values.short_description,
    description: values.description,
    required_skills: values.required_skills,
    experience_level: values.experience_level,
    requirements: values.requirements,
    workers_needed: values.workers_needed,
    is_visible: values.is_visible,
    expires_at: toDateString(values.expires_at),
    photos,
  };
}

const onInvalid = () => {
  toast.error("Please fix the highlighted fields");
};

export function useJobForm(initial?: JobFormData) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const photoRefs = usePhotoRefs();
  const form = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: initial ?? emptyJobValues(),
  });

  const { mutateAsync } = useMutation(
    trpc.job.createJob.mutationOptions({
      onSuccess: async ({ jobId }) => {
        await queryClient.invalidateQueries();
        toast.success("Job created successfully");
        router.push(`/job/${jobId}`);
      },
    })
  );

  const onSubmit = async (values: JobFormData) => {
    try {
      const photos = await photoRefs(values.photos);
      await mutateAsync({
        ...formDetails(values, photos),
        ...formTerms(values),
        is_active: values.is_active,
      });
    } catch (error) {
      console.error("Failed to create job:", error);
      toast.error("Failed to create job: " + (error as Error).message);
    }
  };

  return {
    form,
    onSubmit,
    onInvalid,
    isLoading: form.formState.isSubmitting,
  };
}

export function useEditJobForm(editable: EditableJob) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const photoRefs = usePhotoRefs();
  const { job, locked } = editable;
  const form = useForm<JobFormData>({
    resolver: zodResolver(
      jobEditSchema({ locked, deadline: job.expires_at })
    ) as unknown as Resolver<JobFormData>,
    // While locked the resolver drops the terms, but they stay on screen
    defaultValues: jobToFormValues(editable),
  });

  const { mutateAsync } = useMutation(
    trpc.job.updateJob.mutationOptions({
      onSuccess: async ({ restored }) => {
        await queryClient.invalidateQueries();
        toast.success(
          restored
            ? `Job updated. ${restored} application${restored === 1 ? " is" : "s are"} pending again`
            : "Job updated"
        );
        router.push(`/job/${job.id}`);
      },
    })
  );

  const onSubmit = async (values: JobFormData) => {
    try {
      const photos = await photoRefs(values.photos);
      await mutateAsync({
        jobId: job.id,
        details: formDetails(values, photos),
        terms: locked ? undefined : formTerms(values),
      });
    } catch (error) {
      console.error("Failed to update job:", error);
      toast.error("Failed to update job: " + (error as Error).message);
      // Someone may have been accepted meanwhile, which locks the terms
      router.refresh();
    }
  };

  return {
    form,
    onSubmit,
    onInvalid,
    isLoading: form.formState.isSubmitting,
  };
}

/** Closing, reopening and deleting from the list of the user's own jobs. */
export function useJobActions() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const settle = {
    onSuccess: async ({ message }: { message: string }) => {
      toast.success(message);
      await queryClient.invalidateQueries();
    },
    onError: async (error: { message: string }) => {
      toast.error(error.message);
      await queryClient.invalidateQueries(trpc.job.pathFilter());
    },
  };

  const open = useMutation(trpc.job.setJobOpen.mutationOptions(settle));
  const remove = useMutation(trpc.job.deleteJob.mutationOptions(settle));

  return {
    setOpen: (jobId: string, value: boolean) =>
      open.mutate({ jobId, open: value }),
    deleteJob: (jobId: string) => remove.mutateAsync({ jobId }),
    isDeleting: remove.isPending,
  };
}

type JobPage = inferRouterOutputs<AppRouter>["job"]["getAll"];
type SavedPage = inferRouterOutputs<AppRouter>["job"]["getSaved"];
type MemberJobsPage = inferRouterOutputs<AppRouter>["user"]["openJobs"];

/** The same list, with one job's heart changed on whichever page has it. */
function withSaved<
  Page extends { items: { job: { id: string }; isSaved: boolean }[] },
>(
  data: InfiniteData<Page>,
  jobId: string,
  next: (current: boolean) => boolean
): InfiniteData<Page> {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.job.id === jobId ? { ...item, isSaved: next(item.isSaved) } : item
      ),
    })),
  };
}

export function useToggleSaveJob() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  /** Updates the job in every cached list page and in its detail view. */
  const setSaved = (jobId: string, next: (current: boolean) => boolean) => {
    queryClient.setQueriesData<InfiniteData<JobPage>>(
      trpc.job.getAll.infiniteQueryFilter(),
      (old) => old && withSaved(old, jobId, next)
    );
    queryClient.setQueryData(
      trpc.job.getOne.queryKey({ jobId }),
      (old) => old && { ...old, isSaved: next(old.isSaved) }
    );
    queryClient.setQueriesData<InfiniteData<SavedPage>>(
      trpc.job.getSaved.infiniteQueryFilter(),
      (old) => old && withSaved(old, jobId, next)
    );
    // A member's profile lists their jobs too
    queryClient.setQueriesData<InfiniteData<MemberJobsPage>>(
      trpc.user.openJobs.infiniteQueryFilter(),
      (old) => old && withSaved(old, jobId, next)
    );
    queryClient.setQueriesData<inferRouterOutputs<AppRouter>["user"]["profile"]>(
      trpc.user.profile.queryFilter(),
      (old) =>
        old && {
          ...old,
          openJobs: old.openJobs.map((item) =>
            item.job.id === jobId
              ? { ...item, isSaved: next(item.isSaved) }
              : item
          ),
        }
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
        await queryClient.invalidateQueries(trpc.job.getSaved.pathFilter());
      },
      onError: async (error, { jobId }) => {
        console.error("Failed to save job:", error);
        toast.error("Failed to save job");
        await Promise.all([
          queryClient.invalidateQueries(trpc.job.getAll.pathFilter()),
          queryClient.invalidateQueries(trpc.job.getOne.queryFilter({ jobId })),
          queryClient.invalidateQueries(trpc.job.getSaved.pathFilter()),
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
    } catch (error) {
      console.error("Failed to apply to job:", error);
    }
  };

  return { form, onSubmit, isLoading: form.formState.isSubmitting };
};

export const useHandleApplicationStatusChange = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { mutateAsync, isPending } = useMutation(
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

  return { handleStatusChange, isPending };
};
