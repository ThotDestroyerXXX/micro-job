const STEPS = [
  {
    title: "Find a job.",
    text: "Search by keyword and place, then narrow it by pay or type.",
  },
  {
    title: "Apply.",
    text: "Send a short application. The person who posted the job decides.",
  },
  {
    title: "Do the work.",
    text: "Once you are accepted you can see the exact address. Payment is arranged between the two of you.",
  },
];

export default function HowItWorks() {
  return (
    <section className='space-y-3'>
      <h2 className='text-lg font-semibold'>How it works</h2>
      <ol className='max-w-2xl list-decimal space-y-2 pl-5 text-sm marker:text-muted-foreground'>
        {STEPS.map(({ title, text }) => (
          <li key={title}>
            <span className='font-medium'>{title}</span> {text}
          </li>
        ))}
      </ol>
    </section>
  );
}
