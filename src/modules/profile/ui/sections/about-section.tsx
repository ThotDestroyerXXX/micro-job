"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Panel } from "@/components/panel";
import { Facts } from "@/components/section";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import type { Session } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { FormFieldWrapper } from "@/modules/auth/ui/components/form-field-wrapper";
import PlaceSearch from "@/modules/location/ui/place-search";
import { useTRPC } from "@/trpc/client";
import {
  BasicInformationFormData,
  basicInformationSchema,
} from "../../config/profile.config";
import { useRefreshThen } from "../../hooks/use-refresh-then";
import { EditButton, SaveCancel } from "../components/form-actions";
import ProfilePhoto from "../components/profile-photo";

type User = Session["user"];

const FIELDS = [
  { name: "firstName", label: "First name", placeholder: "Sari" },
  { name: "lastName", label: "Last name", placeholder: "Wijaya" },
  { name: "username", label: "Username", placeholder: "sariwijaya" },
] as const;

function toFormValues(user: User): BasicInformationFormData {
  const [firstName, ...rest] = user.name.trim().split(/\s+/);
  return {
    firstName,
    lastName: rest.join(" "),
    username: user.displayUsername ?? user.username ?? "",
    bio: user.bio ?? "",
    location: user.location ?? "",
    latitude: user.latitude == null ? null : Number(user.latitude),
    longitude: user.longitude == null ? null : Number(user.longitude),
  };
}

function AboutForm({
  user,
  onDone,
}: Readonly<{ user: User; onDone: () => void }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isRefreshing, refreshThen } = useRefreshThen();
  // Mounted when editing starts, so it starts from what is saved
  const form = useForm<BasicInformationFormData>({
    resolver: zodResolver(basicInformationSchema),
    defaultValues: toFormValues(user),
  });
  const save = useMutation(
    trpc.profile.updateUserProfile.mutationOptions({
      onSuccess: async () => {
        toast.success("Profile updated successfully");
        await queryClient.invalidateQueries();
        refreshThen(onDone);
      },
      onError: (error) => {
        toast.error("Failed to update profile: " + error.message);
      },
    })
  );

  const submit = ({ firstName, lastName, ...rest }: BasicInformationFormData) =>
    save.mutate({
      ...rest,
      name: [firstName, lastName].filter(Boolean).join(" "),
    });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className='space-y-4'>
        <div className='grid gap-4 sm:grid-cols-2'>
          {FIELDS.map((field) => (
            <FormFieldWrapper key={field.name} control={form.control} {...field} />
          ))}
        </div>
        <FormField
          control={form.control}
          name='bio'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bio</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={4}
                  placeholder='What you do and what you are good at'
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='location'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Location</FormLabel>
              <FormControl>
                <PlaceSearch
                  value={field.value ?? ""}
                  placeholder='City or neighbourhood'
                  onSelect={(place) => {
                    field.onChange(place?.area ?? "");
                    form.setValue("latitude", place?.latitude ?? null);
                    form.setValue("longitude", place?.longitude ?? null);
                  }}
                />
              </FormControl>
              <FormDescription>Used to show you jobs nearby.</FormDescription>
            </FormItem>
          )}
        />
        <SaveCancel
          isSaving={save.isPending || isRefreshing}
          onCancel={onDone}
        />
      </form>
    </Form>
  );
}

function AboutDetails({ user }: Readonly<{ user: User }>) {
  return (
    <div className='space-y-3'>
      <div>
        <p className='text-lg font-semibold break-words'>{user.name}</p>
        <p className='text-sm break-words text-muted-foreground'>
          {user.username}
        </p>
      </div>
      {user.bio ? (
        <p className='text-sm break-words whitespace-pre-line'>{user.bio}</p>
      ) : (
        <p className='text-sm text-muted-foreground'>No bio yet.</p>
      )}
      <Facts
        items={[
          ["Location", user.location || "Not set"],
          ["Member since", formatDate(user.createdAt)],
        ]}
      />
    </div>
  );
}

export default function AboutSection({ user }: Readonly<{ user: User }>) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Panel
      title='About'
      anchor='about'
      action={
        !isEditing && (
          <EditButton of='about' onClick={() => setIsEditing(true)} />
        )
      }
    >
      <div className='flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:gap-6'>
        <ProfilePhoto image={user.image ?? null} name={user.name} />
        <div className='min-w-0 flex-1'>
          {isEditing ? (
            <AboutForm user={user} onDone={() => setIsEditing(false)} />
          ) : (
            <AboutDetails user={user} />
          )}
        </div>
      </div>
    </Panel>
  );
}
