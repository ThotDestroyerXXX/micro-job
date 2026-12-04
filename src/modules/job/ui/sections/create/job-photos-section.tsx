import { useEffect, useRef } from "react";
import { UseFormReturn, useWatch } from "react-hook-form";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MAX_JOB_PHOTOS,
  PHOTO_TYPES,
  photoProblem,
  photoUrl,
} from "@/modules/photo/config/photo.config";
import type { JobFormData, PhotoDraft } from "../../../config/job.config";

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
      className='aspect-[4/3] w-full rounded-lg object-cover'
    />
  );
}

export default function JobPhotosSection({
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
    <section>
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <div className='w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center'>
              <span className='text-sm font-semibold text-gray-600'>6</span>
            </div>
            Photos
          </CardTitle>
          <CardDescription>
            Up to {MAX_JOB_PHOTOS} photos, JPG, PNG or WebP, 5 MB each. The
            first one is the cover.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className='grid grid-cols-2 gap-4 md:grid-cols-4'>
            {photos.map((photo, index) => (
              <li key={photo.key} className='space-y-2'>
                <div className='relative'>
                  <Preview photo={photo} alt={`Photo ${index + 1}`} />
                  <Button
                    type='button'
                    size='icon'
                    variant='secondary'
                    className='absolute right-2 top-2 h-7 w-7 rounded-full'
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => change(photos.filter((p) => p !== photo))}
                  >
                    <X className='h-4 w-4' />
                  </Button>
                  {index === 0 && (
                    <Badge className='absolute bottom-2 left-2'>Cover</Badge>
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
                <label className='flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 text-sm text-gray-600 hover:bg-gray-50 focus-within:ring-2'>
                  <ImagePlus className='h-6 w-6 text-gray-400' />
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
        </CardContent>
      </Card>
    </section>
  );
}
