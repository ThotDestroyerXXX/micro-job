"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { EmptyLine, Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getExperienceLevel, Skill } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { useRefreshThen } from "../../hooks/use-refresh-then";
import { EditButton, SaveCancel } from "../components/form-actions";
import YearsSelect, { years } from "../components/years-select";

const NEW_SKILL = { name: "", years: 1 };

function SkillsForm({
  saved,
  onDone,
}: Readonly<{ saved: Skill[]; onDone: () => void }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isRefreshing, refreshThen } = useRefreshThen();
  const [skills, setSkills] = useState(saved);
  const [added, setAdded] = useState(NEW_SKILL);
  const save = useMutation(
    trpc.profile.updateUserSkills.mutationOptions({
      onSuccess: async () => {
        toast.success("Skills updated successfully");
        await queryClient.invalidateQueries();
        refreshThen(onDone);
      },
      onError: () => {
        toast.error("Failed to update skills");
      },
    })
  );

  const name = added.name.trim();
  const isListed = skills.some(
    (skill) => skill.name.toLowerCase() === name.toLowerCase()
  );

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name || isListed) return;
    setSkills([...skills, { ...added, name }]);
    setAdded(NEW_SKILL);
  };

  return (
    <div className='space-y-4 p-4'>
      {skills.length > 0 && (
        <ul aria-label='Your skills' className='divide-y rounded-md border'>
          {skills.map((skill) => (
            <li key={skill.name} className='flex items-center gap-2 p-2 pl-3'>
              <span className='min-w-0 flex-1 text-sm break-words'>
                {skill.name}
              </span>
              <YearsSelect
                label={`Years of ${skill.name}`}
                value={skill.years}
                onChange={(value) =>
                  setSkills(
                    skills.map((item) =>
                      item === skill ? { ...item, years: value } : item
                    )
                  )
                }
              />
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='size-8 shrink-0'
                aria-label={`Remove ${skill.name}`}
                onClick={() =>
                  setSkills(skills.filter((item) => item !== skill))
                }
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className='space-y-1'>
        <div className='flex flex-wrap gap-2'>
          <Input
            aria-label='New skill'
            placeholder='For example, gardening'
            maxLength={50}
            value={added.name}
            onChange={(event) =>
              setAdded({ ...added, name: event.target.value })
            }
            className='h-8 min-w-40 flex-1'
          />
          <YearsSelect
            label='Years of experience'
            value={added.years}
            onChange={(value) => setAdded({ ...added, years: value })}
          />
          <Button
            type='submit'
            variant='outline'
            size='sm'
            disabled={!name || isListed}
          >
            Add
          </Button>
        </div>
        {name && isListed && (
          <p role='alert' className='text-sm text-destructive'>
            That skill is already listed.
          </p>
        )}
      </form>
      <SaveCancel
        isSaving={save.isPending || isRefreshing}
        onCancel={onDone}
        onSave={() => save.mutate({ skills })}
      />
    </div>
  );
}

export default function SkillSection({
  skills,
}: Readonly<{ skills: Skill[] }>) {
  const [isEditing, setIsEditing] = useState(false);

  let content;
  if (isEditing) {
    content = <SkillsForm saved={skills} onDone={() => setIsEditing(false)} />;
  } else if (skills.length === 0) {
    content = <EmptyLine>No skills added yet.</EmptyLine>;
  } else {
    content = (
      <>
        <ul className='divide-y text-sm'>
          {skills.map((skill) => (
            <li key={skill.name} className='px-4 py-2.5 break-words'>
              {skill.name}
              <span className='text-muted-foreground'>
                {" "}
                · {years(skill.years)}
              </span>
            </li>
          ))}
        </ul>
        <p className='border-t px-4 py-2.5 text-sm text-muted-foreground'>
          Employers see your experience level as{" "}
          {getExperienceLevel(skills).toLowerCase()}.
        </p>
      </>
    );
  }

  return (
    <Panel
      title='Skills'
      anchor='skills'
      action={
        !isEditing && (
          <EditButton of='skills' onClick={() => setIsEditing(true)} />
        )
      }
    >
      {content}
    </Panel>
  );
}
