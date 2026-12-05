import Link from "next/link";
import PlainNotice from "@/components/plain-notice";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFoundPage() {
  return (
    <PlainNotice title='Page not found' text='We could not find that page.'>
      <Button asChild>
        <Link href='/job'>Browse jobs</Link>
      </Button>
    </PlainNotice>
  );
}
