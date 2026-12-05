"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/user-avatar";
import { PHOTO_TYPES, photoProblem } from "@/modules/photo/config/photo.config";
import { usePhotoUpload } from "@/modules/photo/lib/use-photo-upload";
import { useTRPC } from "@/trpc/client";

/** The profile picture; a change is saved as soon as it is chosen. */
export default function ProfilePhoto({
  image,
  name,
}: Readonly<{ image: string | null; name: string }>) {
  const trpc = useTRPC();
  const router = useRouter();
  const upload = usePhotoUpload();
  const setAvatar = useMutation(trpc.photo.setAvatar.mutationOptions());
  const [isBusy, setIsBusy] = useState(false);

  const save = async (file: File | null) => {
    const problem = file && photoProblem(file);
    if (problem) return toast.error(problem);

    setIsBusy(true);
    try {
      const photo = file ? await upload(file, "avatar") : null;
      await setAvatar.mutateAsync({ photo });
      toast.success(file ? "Profile photo updated" : "Profile photo removed");
      // The navbar and this page read the photo on the server
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    }
    setIsBusy(false);
  };

  return (
    <div className='flex shrink-0 flex-col items-center gap-2'>
      <UserAvatar className='size-24' image={image} alt={name} />
      <div className='flex gap-2'>
        <Button asChild size='sm' variant='outline'>
          <label className='cursor-pointer focus-within:ring-2'>
            <Camera className='h-4 w-4' />
            {isBusy ? "Saving..." : "Change photo"}
            <input
              type='file'
              accept={PHOTO_TYPES.join()}
              className='sr-only'
              disabled={isBusy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) save(file);
              }}
            />
          </label>
        </Button>
        {image && (
          <Button
            type='button'
            size='sm'
            variant='ghost'
            aria-label='Remove photo'
            disabled={isBusy}
            onClick={() => save(null)}
          >
            <Trash2 className='h-4 w-4' />
          </Button>
        )}
      </div>
    </div>
  );
}
