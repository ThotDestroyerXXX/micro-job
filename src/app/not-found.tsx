import Link from "next/link";
import NotFound from "@/components/not-found";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFoundPage() {
  return (
    <div className='min-h-[70vh] flex flex-col items-center justify-center gap-4 p-6'>
      <NotFound message='We could not find that page.' />
      <Button asChild>
        <Link href='/job'>Browse jobs</Link>
      </Button>
    </div>
  );
}
