import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PostPrompt() {
  return (
    <section className='flex flex-wrap items-center justify-between gap-3 border-t pt-6'>
      <p className='text-sm'>
        Need a hand with something? Post the task and choose who does it.
      </p>
      <Button asChild>
        <Link href='/job/create'>Post a job</Link>
      </Button>
    </section>
  );
}
