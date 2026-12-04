"use client";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import UnreadBadge from "./unread-badge";
import { useUnreadMessages } from "./use-unread-messages";

/** The navbar's way to the messages on wider screens. */
export default function MessagesLink() {
  const unread = useUnreadMessages(true);
  return (
    <Button
      asChild
      variant='ghost'
      size='icon'
      className='relative shrink-0 max-sm:hidden'
    >
      <Link
        href='/messages'
        aria-label={unread ? `Messages, ${unread} unread` : "Messages"}
      >
        <MessageCircle className='size-5' />
        <UnreadBadge count={unread} />
      </Link>
    </Button>
  );
}
