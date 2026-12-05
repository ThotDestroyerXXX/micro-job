import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Star } from "lucide-react";
import { Stars } from "@/components/rating";
import type { Reputation } from "@/modules/application/server/queries";
import ReviewList, { ReviewListProps } from "../components/review-list";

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
  userId,
  viewerId,
  isSelf = true,
  reviewAction,
}: Readonly<
  Omit<ReviewListProps, "isSelf"> & {
    reputation: Reputation;
    isSelf?: boolean;
  }
>) {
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
          <ReviewList
            first={reputation}
            userId={userId}
            viewerId={viewerId}
            isSelf={isSelf}
            reviewAction={reviewAction}
          />
        </CardContent>
      </Card>
    </section>
  );
}
