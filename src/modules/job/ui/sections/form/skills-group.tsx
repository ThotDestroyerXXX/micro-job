"use client";
import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import SelectForm from "@/components/select-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EXPERIENCE_LEVELS } from "@/db/enums";
import type { JobFormData } from "../../../config/job.config";
import FormGroup from "../../components/form-group";

/** Skills typed one at a time and kept as a list. */
function SkillList({ form }: Readonly<{ form: UseFormReturn<JobFormData> }>) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const skills = useWatch({ control: form.control, name: "required_skills" });

  const change = (next: string[]) =>
    form.setValue("required_skills", next, { shouldValidate: true });
  const add = () => {
    const skill = typed.trim();
    const current = form.getValues("required_skills");
    if (skill && !current.includes(skill)) change([...current, skill]);
    setTyped("");
  };

  return (
    <div className='space-y-2'>
      <Label htmlFor={id}>Required skills (optional)</Label>
      <div className='flex gap-2'>
        <Input
          id={id}
          value={typed}
          maxLength={50}
          placeholder='Add a skill, then press Enter'
          onChange={(event) => setTyped(event.target.value)}
          // Whatever was typed is kept when moving on
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          className='size-10'
          aria-label='Add skill'
          onClick={add}
        >
          <Plus />
        </Button>
      </div>
      {skills.length > 0 && (
        <ul className='flex flex-wrap gap-2'>
          {skills.map((skill) => (
            <li key={skill} className='max-w-full'>
              <Badge variant='outline' className='max-w-full gap-1 pr-0.5'>
                <span className='truncate'>{skill}</span>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='size-5'
                  aria-label={`Remove ${skill}`}
                  onClick={() => change(skills.filter((item) => item !== skill))}
                >
                  <X className='size-3' />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <FormField
        control={form.control}
        name='required_skills'
        render={() => (
          <FormItem>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

export default function SkillsGroup({
  form,
}: Readonly<{ form: UseFormReturn<JobFormData> }>) {
  return (
    <FormGroup title='Skills' description='What someone should be able to do.'>
      <SkillList form={form} />
      <FormField
        control={form.control}
        name='experience_level'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Experience level</FormLabel>
            <SelectForm field={field} list={EXPERIENCE_LEVELS} />
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name='requirements'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Other requirements (optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="For example: a driver's licence, or your own tools"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </FormGroup>
  );
}
