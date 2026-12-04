import { Button, Heading, Link, Section, Text } from "react-email";
import { Layout } from "@/components/email-layout";

export function NotificationEmail({
  title,
  body,
  url,
  action = "Open MicroJob",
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
      <Section className='text-center'>
        <Heading
          as='h1'
          className='text-[22px] font-semibold leading-[30px] text-gray-900'
        >
          {title}
        </Heading>
        <Text className='mt-[16px] text-[16px] leading-[24px] text-gray-600'>
          {body}
        </Text>
        {url && (
          <Button
            href={url}
            className='mt-[24px] rounded-[8px] bg-indigo-600 px-[20px] py-[12px] font-semibold text-white'
          >
            {action}
          </Button>
        )}
        {unsubscribeUrl && (
          <Text className='mt-[32px] text-[12px] leading-[18px] text-gray-400'>
            Don&apos;t want emails like this?{" "}
            <Link href={unsubscribeUrl} className='text-gray-500 underline'>
              Unsubscribe
            </Link>
          </Text>
        )}
      </Section>
    </Layout>
  );
}
