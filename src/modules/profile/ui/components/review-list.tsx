"use client";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import LoadMore from "@/components/load-more";
import { Stars } from "@/components/rating";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import type { Reputation } from "@/modules/application/server/queries";
import { reviewId } from "@/modules/report/config/report.config";
import ReportDialog from "@/modules/report/ui/report-dialog";
import { useTRPC } from "@/trpc/client";

type Review = Reputation["reviews"][number];

export interface ReviewListProps {
  /** Whose reviews these are */
  userId: string;
  /** Who is looking: they may report what others wrote */
  viewerId: string;
  /** Whether this is the viewer's own record */
  isSelf: boolean;
  /** Something a moderator can do with a review */
  reviewAction?: (review: Review) => React.ReactNode;
}

/** The reviews that arrived with the page, and more of them on request. */
export default function ReviewList({
  userId,
  viewerId,
  isSelf,
  reviewAction,
  first,
}: Readonly<ReviewListProps & { first: Reputation }>) {
  const trpc = useTRPC();
  const query = useInfiniteQuery(
    trpc.user.reviews.infiniteQueryOptions(
      { userId },
      {
        ...offsetPaging,
        initialData: {
          pages: [{ items: first.reviews, nextCursor: first.moreReviews }],
          pageParams: [null],
        },
      }
    )
  );
  const reviews = loadedItems(
    query.data?.pages ?? [],
    (review) => review.applicationId
  );

  if (reviews.length === 0) {
    return <p className='text-center text-gray-500'>No reviews yet.</p>;
  }
  return (
    <div className='space-y-3'>
      <ul className='divide-y'>
        {reviews.map((review) => (
          <li key={review.applicationId} className='py-4'>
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
              {review.writtenAt && ` · ${formatDateShort(review.writtenAt)}`}
            </p>
            {reviewAction && <div className='mt-2'>{reviewAction(review)}</div>}
          </li>
        ))}
      </ul>
      <LoadMore query={query} label='More Reviews' />
    </div>
  );
}
