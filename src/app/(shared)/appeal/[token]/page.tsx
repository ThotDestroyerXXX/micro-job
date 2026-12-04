import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TRPCError } from "@trpc/server";
import { getAppeal } from "@/modules/appeal/server/appeal";
import AppealView from "@/modules/appeal/ui/appeal-view";

export const metadata: Metadata = {
  title: "Appeal a suspension",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token } = await params;
  const found = await getAppeal(token).catch((error) => {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  });

  return <AppealView token={token} state={found.state} reason={found.reason} />;
}
