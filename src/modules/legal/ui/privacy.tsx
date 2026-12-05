import Link from "next/link";
import { MINIMUM_AGE, OPERATOR } from "../config/legal";
import Contact from "./contact";
import LegalDocument, { Section } from "./document";

// A plain-English draft of what the site really does with personal data. Keep it
// true when the code changes, have it reviewed by someone qualified, and raise
// TERMS_VERSION after changes members must agree to.
const sections: Section[] = [
  {
    title: "What you give us",
    body: (
      <ul>
        <li>
          <strong>Your account:</strong> name, username, email address and a
          password, which is stored only in a scrambled (hashed) form.
        </li>
        <li>
          <strong>Your profile, if you fill it in:</strong> phone number, photo,
          description, area and map position, skills, free weekdays and whether
          you are taking work.
        </li>
        <li>
          <strong>Jobs you post:</strong> descriptions, dates, pay, area, exact
          address, map position and photos.
        </li>
        <li>
          <strong>What you do with others:</strong> applications and their cover
          letters, records of work and pay, reviews, messages and photos in
          chats, saved jobs, blocks, reports and appeals.
        </li>
        <li>
          <strong>Your choices:</strong> email settings and the version of these
          documents you agreed to, with the time.
        </li>
      </ul>
    ),
  },
  {
    title: "What is collected automatically",
    body: (
      <>
        <ul>
          <li>
            Your internet address and browser type, kept with your sign-in
            sessions, and your internet address in short-lived counters that
            stop abuse.
          </li>
          <li>
            A cookie that keeps you signed in, and one that remembers whether
            you like distances in kilometres or miles.
          </li>
          <li>
            Your device&apos;s position only when you choose to use it. For
            searching it is rounded to about a kilometre.
          </li>
        </ul>
        <p>We use no advertising or analytics cookies.</p>
      </>
    ),
  },
  {
    title: "Why we use it",
    body: (
      <ul>
        <li>to run your account and show jobs, profiles and reviews;</li>
        <li>to connect the two sides of a job and let them talk;</li>
        <li>to send codes, notices and, unless you switch them off, emails;</li>
        <li>to keep people safe, handle reports and stop abuse;</li>
        <li>to meet legal duties.</li>
      </ul>
    ),
  },
  {
    title: "Who can see it",
    body: (
      <ul>
        <li>
          <strong>Anyone, signed in or not,</strong> can see open public jobs:
          their text, photos, area, a position rounded to about a kilometre, and
          the employer&apos;s name, photo and rating.
        </li>
        <li>
          <strong>Signed-in members</strong> can see profiles: name, photo,
          description, area, skills, free weekdays, ratings, reviews and open
          jobs.
        </li>
        <li>
          <strong>An employer you apply to</strong> sees your application and
          profile.
        </li>
        <li>
          <strong>The other side of accepted work</strong> sees your email
          address and phone number while your chat is open. A worker who was
          accepted sees the job&apos;s exact address.
        </li>
        <li>
          <strong>Moderators</strong> see members&apos; names, usernames and
          email addresses, what was reported, and, for a reported message, the
          messages around it, including earlier wording and deleted messages.
        </li>
        <li>We do not sell your data.</li>
      </ul>
    ),
  },
  {
    title: "Companies that help run the site",
    body: (
      <>
        <ul>
          <li>Vercel hosts the site, with servers in Singapore.</li>
          <li>Neon stores the database.</li>
          <li>
            Cloudinary stores photos. Your browser uploads them there directly.
          </li>
          <li>
            Geoapify turns typed places and shared positions into addresses.
          </li>
          <li>
            OpenStreetMap provides map pictures, which your browser requests
            directly.
          </li>
          <li>
            Google sends our emails, and an email may load its fonts from
            Google.
          </li>
        </ul>
        <p>
          Some of them process data outside Indonesia. We may also disclose data
          when the law requires it.
        </p>
      </>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <>
        <p>
          We keep your data while you have an account. Codes expire quickly,
          abuse counters are cleared within days, and photos that were uploaded
          but never used are removed after about a day.
        </p>
        <p>
          A message you delete or edit is hidden from the other person, but the
          original is kept so that reports can be checked.
        </p>
        <p>
          When you delete your account, we remove your name, email address,
          phone number, photo, profile, sign-in, the exact addresses and photos
          of your jobs, and your name from notifications others received. Work
          records, reviews, messages and chat photos you shared stay with the
          other person, shown under &ldquo;Deleted member&rdquo;. Text that you
          or others typed is not searched for names.
        </p>
      </>
    ),
  },
  {
    title: "Your rights",
    body: (
      <>
        <p>
          Under Indonesia&apos;s Personal Data Protection Law (Law No. 27 of
          2022) you may ask about the data we hold on you, get a copy, have it
          corrected, deleted or its use limited, withdraw consent, object, and
          complain. Some data may have to be kept where the law requires it or
          where it belongs to another person&apos;s record too.
        </p>
        <ul>
          <li>
            See and correct your details on your{" "}
            <Link href='/profile' className='text-blue-600'>
              profile
            </Link>{" "}
            and in your{" "}
            <Link href='/profile/settings' className='text-blue-600'>
              settings
            </Link>
            .
          </li>
          <li>Download your data in your settings.</li>
          <li>Delete your account there.</li>
          <li>
            Choose which emails you get there, or use the unsubscribe link in an
            email.
          </li>
          <li>For anything else, contact us.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        We limit who can see what, keep chat photos private to the two people in
        the conversation and moderators checking a report, and protect data in
        transit. No system is perfectly safe. If a breach affects your data, we
        will tell you as the law requires.
      </p>
    ),
  },
  {
    title: "Age",
    body: (
      <p>
        {OPERATOR} is only for people aged {MINIMUM_AGE} or older. If you
        believe a younger person has an account, tell us.
      </p>
    ),
  },
  {
    title: "Changes",
    body: (
      <p>
        When this policy changes in a way that needs your agreement, we ask for
        it on the site.
      </p>
    ),
  },
  { title: "Contact", body: <Contact /> },
];

export default function Privacy() {
  return (
    <LegalDocument
      title='Privacy Policy'
      intro={`This explains what ${OPERATOR} collects about you, why, and what you can do about it.`}
      sections={sections}
    />
  );
}
