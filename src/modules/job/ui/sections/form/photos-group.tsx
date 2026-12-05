"use client";
import { useEffect, useRef } from "react";
import { UseFormReturn, useWatch } from "react-hook-form";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MAX_JOB_PHOTOS,
  PHOTO_TYPES,
  photoProblem,
  photoUrl,
} from "@/modules/photo/config/photo.config";
import type { JobFormData, PhotoDraft } from "../../../config/job.config";
import FormGroup from "../../components/form-group";

function Preview({ photo, alt }: Readonly<{ photo: PhotoDraft; alt: string }>) {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!photo.file) return;
    const url = URL.createObjectURL(photo.file);
    if (ref.current) ref.current.src = url;
    // Frees the memory held by the preview
    return () => URL.revokeObjectURL(url);
  }, [photo.file]);

  return (
    // Cloudinary already sizes saved photos, and new ones are local files
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={photo.file ? undefined : photoUrl(photo.url, "thumbnail")}
      alt={alt}
      className='aspect-[4/3] w-full rounded-md border object-cover'
    />
  );
}

export default function PhotosGroup({
  form,
}: Readonly<{ form: UseFormReturn<JobFormData> }>) {
  const photos = useWatch({ control: form.control, name: "photos" });

  const change = (next: PhotoDraft[]) =>
    form.setValue("photos", next, { shouldDirty: true });

  const add = (files: FileList | null) => {
    const chosen = Array.from(files ?? []);
    const room = MAX_JOB_PHOTOS - photos.length;
    if (chosen.length > room) {
      toast.error(`A job can have at most ${MAX_JOB_PHOTOS} photos`);
    }
    const added = chosen.slice(0, room).flatMap((file, index) => {
      const problem = photoProblem(file);
      if (problem) {
        toast.error(`${file.name}: ${problem}`);
        return [];
      }
      return [{ key: `${Date.now()}-${index}-${file.name}`, url: "", file }];
    });
    change([...photos, ...added]);
  };

  return (
    <FormGroup
      title='Photos'
      description={`Optional. Up to ${MAX_JOB_PHOTOS} photos, JPG, PNG or WebP, 5 MB each. The first is the cover.`}
    >
      <ul className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
        {photos.map((photo, index) => (
          <li key={photo.key} className='space-y-2'>
            <div className='relative'>
              <Preview photo={photo} alt={`Photo ${index + 1}`} />
              <Button
                type='button'
                size='icon'
                variant='outline'
                className='absolute top-1.5 right-1.5 size-7'
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => change(photos.filter((p) => p !== photo))}
              >
                <X />
              </Button>
              {index === 0 && (
                <Badge className='absolute bottom-1.5 left-1.5'>Cover</Badge>
              )}
            </div>
            {index > 0 && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                className='w-full'
                onClick={() =>
                  change([photo, ...photos.filter((p) => p !== photo)])
                }
              >
                Make cover
              </Button>
            )}
          </li>
        ))}
        {photos.length < MAX_JOB_PHOTOS && (
          <li>
            <label className='flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input text-sm text-muted-foreground hover:bg-accent/50 focus-within:ring-2 focus-within:ring-ring'>
              <ImagePlus className='size-5' />
              Add photos
              <input
                type='file'
                accept={PHOTO_TYPES.join()}
                multiple
                className='sr-only'
                onChange={(event) => {
                  add(event.target.files);
                  // So that the same file can be chosen again
                  event.target.value = "";
                }}
              />
            </label>
          </li>
        )}
      </ul>
    </FormGroup>
  );
}
