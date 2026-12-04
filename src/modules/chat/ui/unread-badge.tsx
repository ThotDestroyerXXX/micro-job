/** A red count in the corner of an icon. */
export default function UnreadBadge({ count }: Readonly<{ count: number }>) {
  if (count <= 0) return null;
  return (
    <span className='absolute -right-1.5 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold leading-4 text-white'>
      {count > 9 ? "9+" : count}
    </span>
  );
}
