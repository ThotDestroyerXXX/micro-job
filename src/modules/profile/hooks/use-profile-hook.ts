import { DAYS } from "@/db/enums";
import { useTRPC } from "@/trpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BasicInformationFormData,
  basicInformationSchema,
} from "../config/profile.config";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useState } from "react";
import type { Session } from "@/lib/auth";

export function useChangeAcceptingJobs({
  setLoading,
}: {
  setLoading: (loading: boolean) => void;
}) {
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate } = useMutation(
    trpc.profile.changeAccepting.mutationOptions({
      onMutate: () => {
        setLoading(true);
      },
      onSuccess: async () => {
        toast.success("Successfully changed accepting jobs status");
        router.refresh();
        setLoading(false);
      },
      onError: (error) => {
        setLoading(false);
        toast.error("Failed to change accepting jobs status");
        console.error("Failed to change accepting jobs status:", error);
      },
    })
  );

  const changeAcceptingJobs = (isAcceptingJobs: boolean) => {
    mutate({ isAcceptingJobs });
  };

  return { changeAcceptingJobs };
}

export function useUpdateUserAvailability({
  setLoading,
}: {
  setLoading: (loading: boolean) => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { mutate } = useMutation(
    trpc.profile.updateUserAvailability.mutationOptions({
      onMutate: () => {
        setLoading(true);
      },
      onSuccess: async () => {
        toast.success("Availability updated successfully");
        await queryClient.invalidateQueries();
        setLoading(false);
      },
      onError: (error) => {
        setLoading(false);
        toast.error("Failed to update availability");
        console.error("Failed to update availability:", error);
      },
    })
  );

  const updateUserAvailability = (availability: {
    dayOfWeek: (typeof DAYS)[number];
    isBusy: boolean;
  }) => {
    mutate(availability);
  };

  return { updateUserAvailability };
}

function toFormValues(user: Session["user"]): BasicInformationFormData {
  const [firstName, ...rest] = user.name.trim().split(/\s+/);
  return {
    firstName,
    lastName: rest.join(" "),
    username: user.displayUsername ?? user.username ?? "",
    bio: user.bio ?? "",
    phone: user.phoneNumber ?? "",
    location: user.location ?? "",
    latitude: user.latitude == null ? null : Number(user.latitude),
    longitude: user.longitude == null ? null : Number(user.longitude),
  };
}

export function useUpdateUserProfile({
  user,
  setIsEditingProfile,
}: {
  user: Session["user"];
  setIsEditingProfile: (isEditing: boolean) => void;
}) {
  const trpc = useTRPC();
  const form = useForm<BasicInformationFormData>({
    resolver: zodResolver(basicInformationSchema),
    defaultValues: toFormValues(user),
  });
  const queryClient = useQueryClient();
  const router = useRouter();
  const { mutateAsync } = useMutation(
    trpc.profile.updateUserProfile.mutationOptions({
      onSuccess: async () => {
        toast.success("Profile updated successfully");
        await queryClient.invalidateQueries();
        router.refresh();
      },
      onError: (error) => {
        toast.error("Failed to update profile: " + error.message);
      },
    })
  );

  const startEditing = () => {
    // Always start from what is currently saved
    form.reset(toFormValues(user));
    setIsEditingProfile(true);
  };

  const onSubmit = async (values: BasicInformationFormData) => {
    const {
      firstName,
      lastName,
      username,
      bio,
      phone,
      location,
      latitude,
      longitude,
    } = values;
    try {
      await mutateAsync({
        name: [firstName, lastName].filter(Boolean).join(" "),
        username,
        bio,
        phone,
        location,
        latitude,
        longitude,
      });
      setIsEditingProfile(false);
    } catch (error) {
      // Already reported by onError; the form stays open
      console.error("Failed to update profile:", error);
    }
  };

  return {
    form,
    onSubmit,
    startEditing,
    isLoading: form.formState.isSubmitting,
  };
}

interface Skill {
  name: string;
  years: number;
}

interface UseSkillsManagementProps {
  initialSkills: Skill[];
}

export function useSkillsManagement({
  initialSkills,
}: UseSkillsManagementProps) {
  const trpc = useTRPC();
  const [isEditing, setIsEditing] = useState(false);
  const [editSkills, setEditSkills] = useState<Skill[]>([]);
  const [newSkill, setNewSkill] = useState<Skill>({ name: "", years: 1 });
  const [isSaving, setIsSaving] = useState(false);

  const queryClient = useQueryClient();
  const router = useRouter();
  const { mutateAsync } = useMutation(
    trpc.profile.updateUserSkills.mutationOptions({
      onSuccess: async () => {
        toast.success("Skills updated successfully");
        await queryClient.invalidateQueries();
        router.refresh();
      },
      onError: (error) => {
        toast.error("Failed to update skills");
        console.error("Failed to update skills:", error);
      },
    })
  );

  const handleEdit = useCallback(() => {
    setEditSkills([...initialSkills]);
    setIsEditing(true);
  }, [initialSkills]);

  const handleCancel = useCallback(() => {
    setIsEditing(false);
    setEditSkills([]);
    setNewSkill({ name: "", years: 1 });
  }, []);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await mutateAsync({ skills: editSkills });
      setIsEditing(false);
      setNewSkill({ name: "", years: 1 });
    } catch (error) {
      console.error("Failed to save skills:", error);
      // You might want to show a toast notification here
    } finally {
      setIsSaving(false);
    }
  }, [editSkills, mutateAsync]);

  const handleAddSkill = useCallback(() => {
    if (
      newSkill.name.trim() &&
      !editSkills.some(
        (skill) =>
          skill.name.toLowerCase() === newSkill.name.trim().toLowerCase()
      )
    ) {
      setEditSkills((prev) => [
        ...prev,
        { ...newSkill, name: newSkill.name.trim() },
      ]);
      setNewSkill({ name: "", years: 1 });
    }
  }, [newSkill, editSkills]);

  const handleRemoveSkill = useCallback((skillToRemove: string) => {
    setEditSkills((prev) =>
      prev.filter((skill) => skill.name !== skillToRemove)
    );
  }, []);

  const handleUpdateSkillYears = useCallback(
    (skillName: string, years: number) => {
      setEditSkills((prev) =>
        prev.map((skill) =>
          skill.name === skillName ? { ...skill, years } : skill
        )
      );
    },
    []
  );

  const handleNewSkillChange = useCallback((skill: Skill) => {
    setNewSkill(skill);
  }, []);

  return {
    isEditing,
    editSkills,
    newSkill,
    isSaving,
    handleEdit,
    handleCancel,
    handleSave,
    handleAddSkill,
    handleRemoveSkill,
    handleUpdateSkillYears,
    handleNewSkillChange,
  };
}
