import { EmptyLine } from "@/components/panel";

export default function Empty({ text }: Readonly<{ text: string }>) {
  return (
    <div className='rounded-md border bg-card'>
      <EmptyLine>{text}</EmptyLine>
    </div>
  );
}
