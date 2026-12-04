import Link from "next/link";
import { Edit, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** What the person who posted the job can do from its page. */
export default function OwnerCard({
  jobId,
  applicants,
}: Readonly<{ jobId: string; applicants: number }>) {
  return (
    <Card className='border-0 shadow-lg bg-white py-6'>
      <CardHeader>
        <CardTitle className='text-lg'>Your Job</CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        <Button asChild size='lg' className='w-full'>
          <Link href={`/job/manage-applications/${jobId}`}>
            <Users className='h-4 w-4 mr-2' />
            Applicants ({applicants})
          </Link>
        </Button>
        <Button asChild size='lg' variant='outline' className='w-full'>
          <Link href={`/job/${jobId}/edit`}>
            <Edit className='h-4 w-4 mr-2' />
            Edit Job
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
