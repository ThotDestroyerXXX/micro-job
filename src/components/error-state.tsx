"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import NotFound from "@/components/not-found";

export default function ErrorState({
  error,
  reset,
}: Readonly<{ error: Error; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className='min-h-[60vh] flex flex-col items-center justify-center gap-4 p-6'>
      <NotFound message='Something went wrong while loading this page.' />
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
