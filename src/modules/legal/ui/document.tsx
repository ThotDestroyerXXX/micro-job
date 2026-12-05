import Link from "next/link";
import PageHeader from "@/components/page-header";
import { TERMS_UPDATED } from "../config/legal";

export interface Section {
  title: string;
  body: React.ReactNode;
}

/** The layout of the terms and the privacy policy: a document to read. */
export default function LegalDocument({
  title,
  intro,
  sections,
}: Readonly<{ title: string; intro: string; sections: Section[] }>) {
  return (
    <article className='mx-auto max-w-2xl space-y-6 p-4 leading-relaxed sm:p-6 [&_a]:text-primary [&_a]:underline'>
      <PageHeader title={title} description={`Last updated ${TERMS_UPDATED}`} />
      <p>{intro}</p>
      {sections.map((section, index) => (
        <section
          key={section.title}
          className='space-y-3 border-t pt-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5'
        >
          <h2 className='text-lg font-semibold'>
            {index + 1}. {section.title}
          </h2>
          {section.body}
        </section>
      ))}
      <p className='border-t pt-6 text-sm text-muted-foreground'>
        See also the <Link href='/terms'>Terms of Service</Link>, the{" "}
        <Link href='/privacy'>Privacy Policy</Link> and{" "}
        <Link href='/help'>Help</Link>.
      </p>
    </article>
  );
}
