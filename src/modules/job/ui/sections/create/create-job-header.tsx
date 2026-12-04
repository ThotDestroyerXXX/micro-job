export default function CreateJobHeader({
  title,
  description,
}: Readonly<{ title: string; description: string }>) {
  return (
    <header className='mb-8'>
      <h1 className='text-3xl font-bold'>{title}</h1>
      <p className='text-muted-foreground'>{description}</p>
    </header>
  );
}
