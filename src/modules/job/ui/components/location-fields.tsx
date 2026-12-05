import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from "react-hook-form";
import { JobFormData } from "../../config/job.config";
import { LOCATION_TYPES } from "@/db/enums";
import { WORKPLACE_LABELS } from "../../utils/labels";
import SelectForm from "@/components/select-form";
import type { Place } from "@/lib/geo";
import PlaceSearch from "@/modules/location/ui/place-search";

interface LocationFieldsProps {
  form: UseFormReturn<JobFormData>;
  locationType: string;
}

export function LocationFields({
  form,
  locationType: typeLocation,
}: Readonly<LocationFieldsProps>) {
  const choosePlace = (place: Place | null) => {
    const options = { shouldValidate: form.formState.isSubmitted };
    form.setValue("area", place?.area, options);
    form.setValue("latitude", place?.latitude, options);
    form.setValue("longitude", place?.longitude, options);
    form.setValue("address", place?.label ?? "", options);
  };

  return (
    <>
      <FormField
        control={form.control}
        name='location_type'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Workplace</FormLabel>
            <SelectForm
              field={field}
              list={LOCATION_TYPES}
              labels={WORKPLACE_LABELS}
            />
            <FormMessage />
          </FormItem>
        )}
      />

      {typeLocation !== "remote" && (
        <>
          <FormField
            control={form.control}
            name='area'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Find the location</FormLabel>
                <FormControl>
                  <PlaceSearch
                    exact
                    value={field.value ?? ""}
                    placeholder='Start typing the address'
                    onSelect={choosePlace}
                    onBlur={field.onBlur}
                  />
                </FormControl>
                <FormDescription>Everyone sees only this area.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='address'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Exact address</FormLabel>
                <FormControl>
                  <Input placeholder='Street, number, unit' {...field} />
                </FormControl>
                <FormDescription>
                  Shown only to you and to workers you accept.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </>
      )}
    </>
  );
}
