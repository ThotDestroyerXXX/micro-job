import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Star } from "lucide-react";
import { Stars } from "@/components/rating";
import { formatDateShort } from "@/lib/utils";
import type { Reputation } from "@/modules/application/server/queries";

function Side({
  title,
  record,
}: Readonly<{ title: string; record: Reputation["worker"] }>) {
  return (
    <div className='space-y-3'>
      <h3 className='font-semibold text-gray-900'>{title}</h3>
      <div className='flex items-center gap-3'>
        <span className='text-3xl font-bold'>
          {record.rating?.toFixed(1) ?? "–"}
        </span>
        <div>
          <Stars value={record.rating ?? 0} />
          <p className='text-sm text-muted-foreground'>
            {record.reviews} review{record.reviews === 1 ? "" : "s"}
          </p>
        </div>
      </div>
      <p className='text-sm text-gray-600'>
        {record.completed} completed · {record.cancelled} cancelled by you
      </p>
      {record.reviews > 0 && (
        <ul className='space-y-1'>
          {record.stars.map((count, index) => (
            <li key={5 - index} className='flex items-center gap-2 text-sm'>
              <span className='w-8'>{5 - index}★</span>
              <span className='h-2 flex-1 overflow-hidden rounded-full bg-gray-200'>
                <span
                  className='block h-full bg-yellow-500'
                  style={{ width: `${(count / record.reviews) * 100}%` }}
                />
              </span>
              <span className='w-8 text-muted-foreground'>{count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function RatingReviewsSection({
  reputation,
}: Readonly<{ reputation: Reputation }>) {
  return (
    <section>
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <Star className='h-5 w-5 text-yellow-500' />
            Ratings & Reviews
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-6'>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-8'>
            <Side title='As a worker' record={reputation.worker} />
            <Side title='As an employer' record={reputation.employer} />
          </div>
          {reputation.reviews.length === 0 ? (
            <p className='text-center text-gray-500'>No reviews yet.</p>
          ) : (
            <ul className='divide-y'>
              {reputation.reviews.map((review) => (
                <li
                  key={`${review.applicationId}-${review.as}`}
                  className='py-4'
                >
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='font-medium'>{review.author}</span>
                    <Stars value={review.rating} />
                  </div>
                  <p className='text-gray-700 break-words'>{review.text}</p>
                  <p className='text-sm text-muted-foreground break-words'>
                    {review.jobTitle} · you were the {review.as}
                    {review.writtenAt &&
                      ` · ${formatDateShort(review.writtenAt)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
