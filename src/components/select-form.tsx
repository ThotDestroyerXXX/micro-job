import { FormControl } from "./ui/form";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
  SelectItem,
} from "./ui/select";

export default function SelectForm({
  field,
  list,
  labels,
}: Readonly<{
  field: { onChange: (value: string) => void; value: string };
  list: readonly string[];
  /** What to show where a stored value does not read well */
  labels?: Readonly<Record<string, string>>;
}>) {
  return (
    <Select onValueChange={field.onChange} defaultValue={field.value}>
      <FormControl>
        <SelectTrigger className='w-full'>
          <SelectValue placeholder='Choose' />
        </SelectTrigger>
      </FormControl>
      <SelectContent>
        {list.map((item) => (
          <SelectItem key={item} value={item}>
            {labels?.[item] ?? item}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
