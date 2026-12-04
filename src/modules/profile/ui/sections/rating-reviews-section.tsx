import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Flag, Star } from "lucide-react";
import { Stars } from "@/components/rating";
import { formatDateShort } from "@/lib/utils";
import type { Reputation } from "@/modules/application/server/queries";
import { reviewId } from "@/modules/report/config/report.config";
import ReportDialog from "@/modules/report/ui/report-dialog";

function Side({
  title,
  record,
  isSelf,
}: Readonly<{
  title: string;
  record: Reputation["worker"];
  isSelf: boolean;
}>) {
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
        {record.completed} completed · {record.cancelled} cancelled by{" "}
        {isSelf ? "you" : "them"}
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
  isSelf = true,
  reviewAction,
  viewerId,
}: Readonly<{
  reputation: Reputation;
  /** Who is looking: they may report what others wrote */
  viewerId: string;
  /** Whether this is the viewer's own record */
  isSelf?: boolean;
  /** Something a moderator can do with a review */
  reviewAction?: (review: Reputation["reviews"][number]) => React.ReactNode;
}>) {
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
            <Side
              title='As a worker'
              record={reputation.worker}
              isSelf={isSelf}
            />
            <Side
              title='As an employer'
              record={reputation.employer}
              isSelf={isSelf}
            />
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
                    <Link
                      href={`/users/${review.authorId}`}
                      className='font-medium hover:underline'
                    >
                      {review.author}
                    </Link>
                    <Stars value={review.rating} />
                    {review.authorId !== viewerId && (
                      <ReportDialog
                        targetType='review'
                        targetId={reviewId(
                          review.applicationId,
                          // The review was written by the other side
                          review.as === "worker" ? "employer" : "worker"
                        )}
                        trigger={
                          <button
                            type='button'
                            aria-label='Report review'
                            className='ml-auto cursor-pointer p-1 text-gray-300 hover:text-red-600'
                          >
                            <Flag className='h-4 w-4' />
                          </button>
                        }
                      />
                    )}
                  </div>
                  <p className='text-gray-700 break-words'>{review.text}</p>
                  <p className='text-sm text-muted-foreground break-words'>
                    {review.jobTitle} · {isSelf ? "you were" : "they were"} the{" "}
                    {review.as}
                    {review.writtenAt &&
                      ` · ${formatDateShort(review.writtenAt)}`}
                  </p>
                  {reviewAction && (
                    <div className='mt-2'>{reviewAction(review)}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
