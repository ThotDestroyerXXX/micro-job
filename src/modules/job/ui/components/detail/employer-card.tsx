import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Shield } from "lucide-react";
import Link from "next/link";
import Rating from "@/components/rating";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/user-avatar";
import type { PublicUser, RoleRecord } from "@/db/selects";
import { formatDateShort } from "@/lib/utils";

export default function EmployerCard({
  employer,
}: Readonly<{
  employer: PublicUser & RoleRecord & { totalPostedJobs: number };
}>) {
  const facts = [
    ["Member since", formatDateShort(employer.createdAt)],
    ["Jobs posted", employer.totalPostedJobs],
    ["Work completed", employer.completedCount],
    ["Cancelled by them", employer.cancelledCount],
  ] as const;

  return (
    <Card className='border-0 shadow-lg bg-white py-6'>
      <CardHeader>
        <CardTitle className='text-lg'>About the Employer</CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='flex items-center gap-4'>
          <UserAvatar image={employer.image} alt={employer.name} />
          <div>
            <div className='flex items-center gap-2'>
              <h3 className='font-semibold text-gray-900 break-all'>
                {employer.name}
              </h3>
              {employer.isVerified && (
                <Shield className='h-4 w-4 text-blue-500' />
              )}
            </div>
            <div className='mt-1 text-sm'>
              <Rating
                value={employer.employerRating}
                count={employer.reviewCount}
              />
            </div>
          </div>
        </div>

        <p className='text-sm text-gray-700 leading-relaxed break-all'>
          {employer.bio}
        </p>

        <dl className='grid grid-cols-2 gap-4 text-sm'>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className='text-gray-600'>{label}</dt>
              <dd className='font-medium'>{value}</dd>
            </div>
          ))}
        </dl>

        <Button asChild variant='outline' size='lg' className='w-full'>
          <Link href={`/users/${employer.id}`}>View Profile</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
