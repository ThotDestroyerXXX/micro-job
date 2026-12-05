import { Button } from "@/components/ui/button";

/** The button that turns a section into its form. */
export function EditButton({
  of,
  onClick,
}: Readonly<{
  /** What is edited, so that the buttons of a page can be told apart */
  of: string;
  onClick: () => void;
}>) {
  return (
    <Button
      type='button'
      variant='outline'
      size='sm'
      aria-label={`Edit ${of}`}
      onClick={onClick}
    >
      Edit
    </Button>
  );
}

/** The end of a form that edits a section in place. */
export function SaveCancel({
  isSaving,
  onCancel,
  onSave,
}: Readonly<{
  isSaving: boolean;
  onCancel: () => void;
  /** For a section that is not a form; otherwise Save submits */
  onSave?: () => void;
}>) {
  return (
    <div className='flex gap-2'>
      <Button
        type={onSave ? "button" : "submit"}
        size='sm'
        disabled={isSaving}
        onClick={onSave}
      >
        {isSaving ? "Saving..." : "Save"}
      </Button>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={isSaving}
        onClick={onCancel}
      >
        Cancel
      </Button>
    </div>
  );
}
