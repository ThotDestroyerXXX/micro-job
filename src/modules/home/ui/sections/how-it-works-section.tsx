import Link from "next/link";
import { ClipboardCheck, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    icon: Search,
    title: "Search nearby",
    text: "Look for work by keyword and place, then narrow it by pay or type.",
  },
  {
    icon: ClipboardCheck,
    title: "Apply",
    text: "Send your application. The person who posted the job decides.",
  },
  {
    icon: MapPin,
    title: "Get to work",
    text: "Once you are accepted, you can see the exact address.",
  },
];

export default function HowItWorks() {
  return (
    <>
      <section>
        <h2 className='text-2xl font-bold text-gray-900 mb-4'>How it works</h2>
        <ol className='grid grid-cols-1 md:grid-cols-3 gap-4'>
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className='rounded-xl bg-white p-6 shadow-sm'>
              <Icon className='h-8 w-8 text-blue-600 mb-3' />
              <h3 className='font-semibold text-gray-900'>
                {index + 1}. {title}
              </h3>
              <p className='text-sm text-gray-600 mt-1'>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className='flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow-sm'>
        <h2 className='text-2xl font-bold text-gray-900'>
          Need a hand with something?
        </h2>
        <p className='text-gray-600'>Post the task and choose who does it.</p>
        <Button asChild size='lg'>
          <Link href='/job/create'>Post a job</Link>
        </Button>
      </section>
    </>
  );
}
