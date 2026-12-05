import Link from "next/link";
import { MINIMUM_AGE, OPERATOR } from "../config/legal";
import Contact from "./contact";
import LegalDocument, { Section } from "./document";

// A plain-English draft written from what the site does. Have it reviewed by
// someone qualified before relying on it. Raise TERMS_VERSION after changes.
const sections: Section[] = [
  {
    title: `What ${OPERATOR} is`,
    body: (
      <>
        <p>
          {OPERATOR} is a place where members post small and local jobs, and
          other members apply to do them. We provide the site. We are not an
          employer, a party to the work, an agent of either side or a payment
          service.
        </p>
        <p>
          Agreements about work are made between members, who are responsible
          for keeping them.
        </p>
      </>
    ),
  },
  {
    title: "Who may use it",
    body: (
      <>
        <p>
          You must be at least {MINIMUM_AGE} years old and able to enter into an
          agreement. By creating an account you confirm both.
        </p>
        <ul>
          <li>Give true information and keep it up to date.</li>
          <li>Keep your password to yourself. You answer for your account.</li>
          <li>Do not use someone else&apos;s account or pretend to be them.</li>
          <li>Some actions need a verified email address.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Posting jobs",
    body: (
      <>
        <p>
          Describe the work, the place, the dates and the pay honestly. You are
          responsible for the job being lawful and reasonably safe.
        </p>
        <p>Do not post jobs that:</p>
        <ul>
          <li>break the law, or ask someone else to;</li>
          <li>involve sexual services, weapons or illegal substances;</li>
          <li>are unreasonably dangerous;</li>
          <li>discriminate unlawfully;</li>
          <li>ask applicants for money, deposits or personal documents;</li>
          <li>are advertising or a scheme rather than a job.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Applying and doing the work",
    body: (
      <ul>
        <li>Apply only for work you are able and willing to do.</li>
        <li>
          Once an application is accepted, both sides are expected to keep to
          what was agreed. A cancellation is recorded on the profile of whoever
          cancels.
        </li>
        <li>
          When one side marks work as done, the other may confirm or dispute it.
          If nobody answers in time, it counts as completed, as explained on the
          site.
        </li>
        <li>
          Follow any law that applies to the work, including licences, insurance
          and taxes.
        </li>
      </ul>
    ),
  },
  {
    title: "Payment",
    body: (
      <p>
        Members pay each other directly. {OPERATOR} does not receive, hold or
        send money, and cannot refund or recover it. Marking a payment as
        received is only a record kept by the worker. Each member is responsible
        for their own taxes.
      </p>
    ),
  },
  {
    title: "Staying safe",
    body: (
      <>
        <p>
          We do not check identities, backgrounds, qualifications or the quality
          of work. A verified email address shows only that someone can read
          that mailbox.
        </p>
        <p>
          Use your own judgement. Meet in safe places, tell someone where you
          are going, and leave if something feels wrong. In an emergency,
          contact the authorities first.
        </p>
      </>
    ),
  },
  {
    title: "What you write and upload",
    body: (
      <>
        <p>
          Your text and photos remain yours. You allow us to store, copy and
          show them as needed to run the site, for as long as they are on it.
        </p>
        <ul>
          <li>Upload only what you have the right to share.</li>
          <li>Write reviews honestly, about work that happened.</li>
          <li>
            Do not harass, threaten, deceive or insult anyone, or publish other
            people&apos;s private details.
          </li>
          <li>
            Use another member&apos;s contact details and address only for the
            job they were shared for.
          </li>
          <li>
            Do not interfere with the site, collect its data automatically in
            bulk, or try to reach what you are not meant to.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "Moderation",
    body: (
      <p>
        Members can report jobs, profiles, messages and reviews. We may hide
        jobs, remove reviews, or suspend accounts that break these terms or put
        people at risk. A suspended member is emailed the reason at their
        verified address and may appeal once. We are not obliged to check
        everything members post.
      </p>
    ),
  },
  {
    title: "Closing your account",
    body: (
      <p>
        You can delete your account from your settings once you have no accepted,
        unfinished work. What other members share with you, such as completed
        work, reviews and messages, stays with them, as described in the{" "}
        <Link href='/privacy' className='text-blue-600'>
          Privacy Policy
        </Link>
        .
      </p>
    ),
  },
  {
    title: "Our responsibility",
    body: (
      <>
        <p>
          The site is provided as it is. We try to keep it working and safe, but
          do not promise that it will always be available or free of mistakes.
        </p>
        <p>
          As far as the law allows, we are not liable for what members do or
          fail to do, for the quality or outcome of work, for payments between
          members, or for indirect losses. Nothing here removes a right or a
          liability that the law does not allow to be removed.
        </p>
      </>
    ),
  },
  {
    title: "Changes",
    body: (
      <p>
        We may change these terms. When a change needs your agreement, we ask
        for it on the site, and you cannot post, apply, message or review until
        you give it. If you do not agree, you may delete your account.
      </p>
    ),
  },
  {
    title: "Law and disputes",
    body: (
      <p>
        These terms are governed by the laws of the Republic of Indonesia.
        Please contact us first so that we can try to settle a disagreement. If
        that fails, it is for the competent courts of Indonesia.
      </p>
    ),
  },
  { title: "Contact", body: <Contact /> },
];

export default function Terms() {
  return (
    <LegalDocument
      title='Terms of Service'
      intro={`These terms apply when you use ${OPERATOR}. Please read them before creating an account.`}
      sections={sections}
    />
  );
}
