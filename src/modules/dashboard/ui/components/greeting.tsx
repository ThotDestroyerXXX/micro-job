"use client";
import { useSyncExternalStore } from "react";
import { greetingFor } from "../../utils/greeting";

const never = () => () => {};

/**
 * Follows the visitor's own clock, which the server cannot know, so it stays
 * neutral until the page runs in the browser.
 */
export default function Greeting() {
  return useSyncExternalStore(
    never,
    () => greetingFor(new Date().getHours()),
    () => "Welcome back"
  );
}
