import Link from "next/link";
import { Mail, MessageCircle, Phone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Contact } from "../config/chat.config";

/** The ways to reach the other side; email and phone only once shared. */
export default function ContactButtons({
  applicationId,
  contact,
}: Readonly<{
  /** Adds the button that opens the chat */
  applicationId?: string;
  contact: Contact | null;
}>) {
  if (!applicationId && !contact) return null;

  return (
    <div className='flex flex-wrap gap-2'>
      {applicationId && (
        <Button asChild size='sm' variant='outline'>
          <Link href={`/messages/${applicationId}`}>
            <MessageCircle />
            Message
          </Link>
        </Button>
      )}
      {contact && (
        <>
          <Button asChild size='sm' variant='outline'>
            <a href={`mailto:${contact.email}`} title={contact.email}>
              <Mail />
              Email
            </a>
          </Button>
          {contact.phone && (
            <>
              <Button asChild size='sm' variant='outline'>
                <a href={`tel:${contact.phone}`} title={contact.phone}>
                  <Phone />
                  Call
                </a>
              </Button>
              <Button asChild size='sm' variant='outline'>
                <a
                  // WhatsApp takes the number with its country code, digits only
                  href={`https://wa.me/${contact.phone.replace(/\D/g, "")}`}
                  target='_blank'
                  rel='noopener noreferrer'
                >
                  <Send />
                  WhatsApp
                </a>
              </Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
