import { Heading, Section, Text } from "react-email";
import { Layout } from "@/components/email-layout";

const WORDING = {
  verify: {
    title: "Verify Your Email Address",
    intro:
      "Thanks for signing up! Enter this code to confirm your email address:",
  },
  reset: {
    title: "Reset Your Password",
    intro: "Enter this code to choose a new password:",
  },
  change: {
    title: "Confirm Your New Email Address",
    intro: "Enter this code to move your MicroJob account to this address:",
  },
};

export const EmailTemplate = ({
  otpCode,
  purpose = "verify",
}: {
  otpCode: string;
  purpose?: keyof typeof WORDING;
}) => (
  <Layout>
    <Section className='text-center'>
      <Heading
        as='h1'
        className='text-[24px] font-semibold leading-[32px] text-gray-900'
      >
        {WORDING[purpose].title}
      </Heading>
      <Text className='mt-[16px] text-[16px] leading-[24px] text-gray-500'>
        {WORDING[purpose].intro}
      </Text>
      <Section className='mt-[32px]'>
        <Text className='text-[30px] font-bold leading-[40px] text-indigo-600'>
          {otpCode}
        </Text>
      </Section>
      <Text className='mt-[16px] text-[14px] leading-[20px] text-gray-500'>
        The code works for a short time. Do not share it with anyone.
      </Text>
      <Text className='mt-[32px] text-[14px] leading-[20px] text-gray-500'>
        If you did not ask for this, you can ignore this email.
      </Text>
    </Section>
  </Layout>
);
