import { Button, Heading, Link, Text } from "react-email";
import { Layout } from "@/components/email-layout";
import { BRAND_COLOR, SITE_NAME } from "@/lib/site";

export function NotificationEmail({
  title,
  body,
  url,
  action = `Open ${SITE_NAME}`,
  unsubscribeUrl,
}: Readonly<{
  title: string;
  body: string;
  url?: string;
  action?: string;
  unsubscribeUrl?: string;
}>) {
  return (
    <Layout>
      <Heading as='h1' className='m-0 text-[20px] leading-[28px] font-semibold'>
        {title}
      </Heading>
      <Text className='text-[15px] leading-[22px]'>{body}</Text>
      {url && (
        <Button
          href={url}
          className='rounded-[6px] px-[16px] py-[10px] text-[14px] font-semibold text-white'
          style={{ backgroundColor: BRAND_COLOR }}
        >
          {action}
        </Button>
      )}
      {unsubscribeUrl && (
        <Text className='mt-[24px] mb-0 text-[12px] leading-[18px] text-[#6b6b6b]'>
          Don&apos;t want emails like this?{" "}
          <Link href={unsubscribeUrl} className='text-[#6b6b6b] underline'>
            Unsubscribe
          </Link>
        </Text>
      )}
    </Layout>
  );
}
