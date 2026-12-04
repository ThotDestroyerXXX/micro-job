import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarImage } from "./ui/avatar";
import { photoUrl } from "@/modules/photo/config/photo.config";

export default function UserAvatar({
  image,
  alt,
  className,
  ...props
}: Readonly<
  { image: string | null; alt: string } & ComponentProps<typeof Avatar>
>) {
  return (
    <Avatar
      className={cn("h-10 w-10 ring-2 ring-white shrink-0", className)}
      {...props}
    >
      <AvatarImage
        src={image ? photoUrl(image, "avatar") : "/images/avatar-fallback.webp"}
        alt={alt}
        className='shrink-0 object-cover'
      />
    </Avatar>
  );
}
