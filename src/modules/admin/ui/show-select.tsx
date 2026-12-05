"use client";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** "Show …": which part of a list is shown. */
export default function ShowSelect<Value extends string>({
  value,
  options,
  onChange,
}: Readonly<{
  value: Value;
  options: [Value, string][];
  onChange: (value: Value) => void;
}>) {
  const id = useId();
  return (
    <div className='flex items-center gap-2'>
      <Label htmlFor={id}>Show</Label>
      <Select value={value} onValueChange={(next) => onChange(next as Value)}>
        <SelectTrigger id={id} className='w-48 bg-card'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([option, label]) => (
            <SelectItem key={option} value={option}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
