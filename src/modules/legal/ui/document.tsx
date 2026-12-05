import Link from "next/link";
import { TERMS_UPDATED } from "../config/legal";

export interface Section {
  title: string;
  body: React.ReactNode;
}

/** The layout of the terms and the privacy policy. */
export default function LegalDocument({
  title,
  intro,
  sections,
}: Readonly<{ title: string; intro: string; sections: Section[] }>) {
  return (
    <article className='mx-auto max-w-3xl space-y-6 p-4 sm:p-6'>
      <header className='space-y-2'>
        <h1 className='text-3xl font-bold text-gray-900'>{title}</h1>
        <p className='text-sm text-gray-500'>Last updated {TERMS_UPDATED}</p>
        <p className='text-gray-700'>{intro}</p>
      </header>
      {sections.map((section, index) => (
        <section
          key={section.title}
          className='space-y-3 rounded-xl bg-white p-4 text-gray-700 shadow sm:p-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5'
        >
          <h2 className='text-xl font-semibold text-gray-900'>
            {index + 1}. {section.title}
          </h2>
          {section.body}
        </section>
      ))}
      <p className='text-sm text-gray-600'>
        See also the{" "}
        <Link href='/terms' className='text-blue-600'>
          Terms of Service
        </Link>
        , the{" "}
        <Link href='/privacy' className='text-blue-600'>
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href='/help' className='text-blue-600'>
          Help
        </Link>
        .
      </p>
    </article>
  );
}
