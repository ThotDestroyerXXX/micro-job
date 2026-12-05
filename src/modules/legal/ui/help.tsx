import Link from "next/link";
import PageHeader from "@/components/page-header";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Contact from "./contact";

const link = "text-primary underline";

const TOPICS: {
  title: string;
  questions: { question: string; answer: React.ReactNode }[];
}[] = [
  {
    title: "Finding work",
    questions: [
      {
        question: "How do I find jobs near me?",
        answer: (
          <>
            Use{" "}
            <Link href='/job' className={link}>
              Find work
            </Link>{" "}
            and type a place, or share your position. You can filter by
            category, pay, experience and the days you are free.
          </>
        ),
      },
      {
        question: "Why can I not apply?",
        answer:
          "You need a verified email address. A job may also be closed, full, past its deadline or not available to you.",
      },
      {
        question: "Can I take back an application?",
        answer:
          "Yes, while it is still waiting for an answer, under My applications. You can send it again later.",
      },
    ],
  },
  {
    title: "Hiring",
    questions: [
      {
        question: "Who sees my address?",
        answer:
          "Everyone sees the area only. Workers you accept see the exact address.",
      },
      {
        question: "Why can I not change the pay or dates?",
        answer:
          "While someone holds a position, the agreed terms are locked. You can still close the job to new applications.",
      },
    ],
  },
  {
    title: "Work, pay and reviews",
    questions: [
      {
        question: "How is the work finished?",
        answer:
          "Either side marks it done and the other confirms or disputes it. If nobody answers in time, it counts as completed.",
      },
      {
        question: "Does the site pay me?",
        answer:
          "No. Members pay each other directly. You can note on the site that a payment arrived.",
      },
      {
        question: "When can I read a review?",
        answer:
          "Once both sides have written theirs, or when the 14 days for reviewing have passed.",
      },
    ],
  },
  {
    title: "Safety and your account",
    questions: [
      {
        question: "Someone is behaving badly. What can I do?",
        answer:
          "Report the job, member, message or review with the flag button, and block the member from their profile. In an emergency, contact the authorities first.",
      },
      {
        question: "My account was suspended.",
        answer:
          "The email we sent you gives the reason and a link where you can appeal once.",
      },
      {
        question: "How do I change my email, get my data or delete my account?",
        answer: (
          <>
            All three are in your{" "}
            <Link href='/profile/settings' className={link}>
              settings
            </Link>
            .
          </>
        ),
      },
      {
        question: "How do I get fewer emails?",
        answer:
          "Switch kinds of email off in your settings, or use the unsubscribe link in an email. The bell on the site still shows everything.",
      },
    ],
  },
];

export default function Help() {
  return (
    <main className='mx-auto max-w-2xl space-y-8 p-4 sm:p-6'>
      <PageHeader
        title='Help'
        description='Questions people ask about work, pay and accounts.'
      />
      {TOPICS.map((topic) => (
        <section key={topic.title} className='space-y-2'>
          <h2 className='font-semibold'>{topic.title}</h2>
          <Accordion type='multiple' className='rounded-md border bg-card'>
            {topic.questions.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className='px-4'>
                  {item.question}
                </AccordionTrigger>
                {/* Kept in the page while closed, so that it can be found */}
                <AccordionContent
                  forceMount
                  className='px-4 leading-relaxed [[data-state=closed]>&]:hidden'
                >
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
      <section className='space-y-2 border-t pt-6 text-sm'>
        <h2 className='text-base font-semibold'>Contact us</h2>
        <Contact />
      </section>
    </main>
  );
}
