import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Mail, CheckCircle, Phone } from "lucide-react";
import VerifyEmailButton from "../components/verify-email-button";

export default function ContactInfoSection({
  email,
  phone,
  emailVerified,
}: Readonly<{
  email: string;
  phone: string | null;
  emailVerified: boolean;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Mail className='h-5 w-5' />
          Contact Information
        </CardTitle>
        <CardDescription>
          Private. Shown only to the other side of work that was accepted.
          Change your phone number with Edit Profile.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-3'>
        <div className='flex flex-wrap items-center gap-3'>
          <Mail className='h-4 w-4 text-muted-foreground shrink-0' />
          <span className='break-all'>{email}</span>
          {emailVerified ? (
            <CheckCircle
              aria-label='Verified'
              className='h-4 w-4 text-green-500 shrink-0'
            />
          ) : (
            <>
              <span className='text-xs text-orange-600'>Unverified</span>
              <VerifyEmailButton />
            </>
          )}
        </div>
        <div className='flex items-center gap-3'>
          <Phone className='h-4 w-4 text-muted-foreground shrink-0' />
          <span>{phone ?? "No phone number"}</span>
        </div>
      </CardContent>
    </Card>
  );
}
