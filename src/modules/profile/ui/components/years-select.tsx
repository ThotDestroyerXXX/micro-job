import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const years = (count: number) =>
  `${count} year${count === 1 ? "" : "s"}`;

export default function YearsSelect({
  label,
  value,
  onChange,
}: Readonly<{
  label: string;
  value: number;
  onChange: (value: number) => void;
}>) {
  return (
    <Select
      value={value.toString()}
      onValueChange={(next) => onChange(Number(next))}
    >
      <SelectTrigger aria-label={label} size='sm' className='w-28 shrink-0'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CHOICES.map((choice) => (
          <SelectItem key={choice} value={choice.toString()}>
            {years(choice)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
