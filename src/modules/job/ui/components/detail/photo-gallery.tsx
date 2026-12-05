"use client";
import Image from "next/image";
import { useState } from "react";
import { photoUrl } from "@/modules/photo/config/photo.config";

export default function PhotoGallery({
  photos,
  title,
}: Readonly<{ photos: string[]; title: string }>) {
  const [chosen, setChosen] = useState(0);
  if (photos.length === 0) return null;
  // A photo may have been removed since it was chosen
  const shown = Math.min(chosen, photos.length - 1);

  return (
    <div className='space-y-2 pt-1'>
      <div className='relative aspect-video overflow-hidden rounded-md border bg-muted'>
        <Image
          // Cloudinary resizes and compresses; no second pass is needed
          unoptimized
          fill
          src={photoUrl(photos[shown], "gallery")}
          alt={`${title}, photo ${shown + 1} of ${photos.length}`}
          className='object-contain'
          loading='eager'
        />
      </div>
      {photos.length > 1 && (
        <div className='flex gap-2'>
          {photos.map((url, index) => (
            <button
              key={url}
              type='button'
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === shown}
              onClick={() => setChosen(index)}
              className={`relative aspect-[4/3] w-20 overflow-hidden rounded-md border-2 ${
                index === shown ? "border-primary" : "border-transparent"
              }`}
            >
              <Image
                unoptimized
                fill
                src={photoUrl(url, "thumbnail")}
                alt=''
                className='object-cover'
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
