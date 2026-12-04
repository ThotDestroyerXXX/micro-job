"use client";
import { useSyncExternalStore } from "react";
import { formatPickedDate } from "@/lib/dates";

const never = () => () => {};

/**
 * A date in the visitor's own calendar. The server's calendar may already be on
 * another day, so the date is only written once the page runs in the browser.
 */
export default function PickedDate({ value }: Readonly<{ value?: Date }>) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false
  );
  return <>{inBrowser && value ? formatPickedDate(value) : "Select date"}</>;
}
