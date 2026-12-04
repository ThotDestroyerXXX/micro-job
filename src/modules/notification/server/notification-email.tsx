import { Button, Heading, Section, Text } from "react-email";
import { Layout } from "@/components/email-layout";

export function NotificationEmail({
  title,
  body,
  url,
  action = "Open MicroJob",
}: Readonly<{ title: string; body: string; url?: string; action?: string }>) {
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
      </Section>
    </Layout>
  );
}
