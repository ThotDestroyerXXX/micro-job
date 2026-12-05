import Link from "next/link";
import { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footerText?: string;
  footerLinkText?: string;
  footerLinkHref?: string;
  className?: string;
}

/** The narrow bordered box that holds a sign-in form. */
export function AuthCard({
  title,
  description,
  children,
  footerText,
  footerLinkText,
  footerLinkHref,
  className,
}: Readonly<AuthCardProps>) {
  return (
    <Card
      className={cn(
        "w-full max-w-sm gap-5 p-4 shadow-none sm:p-6",
        className
      )}
    >
      <CardHeader className='flex flex-col gap-1 px-0'>
        <CardTitle>
          {/* Its own size: headings of this level are large by default */}
          <h1 className='text-xl leading-snug font-semibold'>{title}</h1>
        </CardTitle>
        {description && (
          <CardDescription className='break-words'>
            {description}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className='px-0'>{children}</CardContent>
      {footerLinkText && footerLinkHref && (
        <CardFooter className='border-t px-0 text-sm text-muted-foreground [.border-t]:pt-4'>
          <p>
            {footerText}{" "}
            <Link href={footerLinkHref} className='text-primary underline'>
              {footerLinkText}
            </Link>
          </p>
        </CardFooter>
      )}
    </Card>
  );
}
