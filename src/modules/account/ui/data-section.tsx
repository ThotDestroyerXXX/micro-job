import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DataSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Download className='h-5 w-5' />
          Your Data
        </CardTitle>
        <CardDescription>
          A file with your profile, jobs, applications, earnings, reviews and
          conversations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant='outline'>
          {/* A plain link: the server answers with the file itself */}
          <a href='/api/account/export'>Download My Data</a>
        </Button>
      </CardContent>
    </Card>
  );
}
