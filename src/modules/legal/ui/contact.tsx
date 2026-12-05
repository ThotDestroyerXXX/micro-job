import { supportEmail } from "../server/support";

/** How to reach the people who run the site. For server components. */
export default function Contact() {
  const email = supportEmail();
  if (!email) {
    return <p>Contact details are coming soon.</p>;
  }
  return (
    <p>
      Write to{" "}
      <a href={`mailto:${email}`} className='break-all text-blue-600 underline'>
        {email}
      </a>
      .
    </p>
  );
}
