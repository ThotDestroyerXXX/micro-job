import Link from "next/link";
import Contact from "./contact";

const link = "text-blue-600 underline";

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
              Jobs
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
    <div className='mx-auto max-w-3xl space-y-6 p-4 sm:p-6'>
      <h1 className='text-3xl font-bold text-gray-900'>Help</h1>
      {TOPICS.map((topic) => (
        <section
          key={topic.title}
          className='space-y-2 rounded-xl bg-white p-4 shadow sm:p-6'
        >
          <h2 className='text-xl font-semibold text-gray-900'>{topic.title}</h2>
          {topic.questions.map((item) => (
            <details key={item.question} className='border-t py-2'>
              <summary className='cursor-pointer font-medium text-gray-900'>
                {item.question}
              </summary>
              <p className='pt-2 text-gray-700'>{item.answer}</p>
            </details>
          ))}
        </section>
      ))}
      <section className='space-y-2 rounded-xl bg-white p-4 text-gray-700 shadow sm:p-6'>
        <h2 className='text-xl font-semibold text-gray-900'>Contact us</h2>
        <Contact />
      </section>
    </div>
  );
}
