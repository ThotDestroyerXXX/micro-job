import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";
import type { PhotoKind } from "../config/photo.config";
import { uploadPhoto } from "./upload";

/** Asks the server for permission, then uploads one file. */
export function usePhotoUpload() {
  const trpc = useTRPC();
  const { mutateAsync } = useMutation(
    trpc.photo.createUpload.mutationOptions()
  );

  return async (file: File, kind: PhotoKind) =>
    uploadPhoto(file, await mutateAsync({ kind }));
}
