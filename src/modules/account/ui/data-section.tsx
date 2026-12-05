import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";

export default function DataSection() {
  return (
    <Panel title='Your data' anchor='data'>
      <div className='space-y-3 p-4 text-sm'>
        <p className='text-muted-foreground'>
          A file with your profile, jobs, applications, earnings, reviews and
          conversations.
        </p>
        <Button asChild variant='outline' size='sm'>
          {/* A plain link: the server answers with the file itself */}
          <a href='/api/account/export'>Download my data</a>
        </Button>
      </div>
    </Panel>
  );
}
