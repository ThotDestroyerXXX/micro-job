import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readUnsubscribe } from "@/modules/notification/config/unsubscribe";
import { isValidUnsubscribe } from "@/modules/notification/server/unsubscribe";
import UnsubscribeView from "@/modules/notification/ui/unsubscribe-view";

export const metadata: Metadata = {
  title: "Email settings",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ u?: string; g?: string; s?: string }>;
}>) {
  const wanted = readUnsubscribe(await searchParams);
  if (
    !wanted ||
    !isValidUnsubscribe(wanted.userId, wanted.group, wanted.signature)
  ) {
    notFound();
  }

  return <UnsubscribeView wanted={wanted} />;
}
