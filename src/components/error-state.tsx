"use client";
import { useEffect } from "react";
import PlainNotice from "@/components/plain-notice";
import { Button } from "@/components/ui/button";

export default function ErrorState({
  error,
  reset,
}: Readonly<{ error: Error; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PlainNotice
      title='Something went wrong'
      text='This page could not be loaded.'
    >
      <Button onClick={reset}>Try again</Button>
    </PlainNotice>
  );
}
