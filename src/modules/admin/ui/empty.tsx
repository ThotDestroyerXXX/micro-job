export default function Empty({ text }: Readonly<{ text: string }>) {
  return (
    <p className='rounded-xl bg-white p-8 text-center text-gray-500 shadow'>
      {text}
    </p>
  );
}
