import { Panel } from "@/components/panel";
import Rating from "@/components/rating";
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
    <div className='space-y-2 p-4 text-sm'>
      <h3 className='font-semibold'>{title}</h3>
      <p>
        <Rating value={record.rating} count={record.reviews} />
      </p>
      <p className='text-muted-foreground'>
        {record.completed} completed · {record.cancelled} cancelled by{" "}
        {isSelf ? "you" : "them"}
      </p>
      {record.reviews > 0 && (
        <ul className='space-y-1 text-xs text-muted-foreground'>
          {record.stars.map((count, index) => (
            <li key={5 - index} className='flex items-center gap-2'>
              <span className='w-6'>{5 - index}★</span>
              <span className='h-1.5 flex-1 overflow-hidden bg-muted'>
                <span
                  className='block h-full bg-foreground/40'
                  style={{ width: `${(count / record.reviews) * 100}%` }}
                />
              </span>
              <span className='w-6 text-right tabular-nums'>{count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Someone's record in both roles, and what was written about them. */
export default function ReviewsSection({
  reputation,
  userId,
  viewerId,
  isSelf,
  reviewAction,
}: Readonly<ReviewListProps & { reputation: Reputation }>) {
  return (
    <Panel title='Reviews' anchor='reviews'>
      <div className='grid divide-y border-b sm:grid-cols-2 sm:divide-x sm:divide-y-0'>
        <Side title='As a worker' record={reputation.worker} isSelf={isSelf} />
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
    </Panel>
  );
}
