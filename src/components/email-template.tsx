import { Heading, Text } from "react-email";
import { Layout } from "@/components/email-layout";
import { BRAND_COLOR, SITE_NAME } from "@/lib/site";

const WORDING = {
  verify: {
    title: "Verify your email address",
    intro: "Enter this code to confirm your email address.",
  },
  reset: {
    title: "Reset your password",
    intro: "Enter this code to choose a new password.",
  },
  change: {
    title: "Confirm your new email address",
    intro: `Enter this code to move your ${SITE_NAME} account to this address.`,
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
    <Heading as='h1' className='m-0 text-[20px] leading-[28px] font-semibold'>
      {WORDING[purpose].title}
    </Heading>
    <Text className='text-[15px] leading-[22px]'>{WORDING[purpose].intro}</Text>
    <Text
      className='text-[32px] leading-[40px] font-semibold tracking-[6px]'
      style={{ color: BRAND_COLOR }}
    >
      {otpCode}
    </Text>
    <Text className='m-0 text-[13px] leading-[20px] text-[#6b6b6b]'>
      The code works for a short time. Do not share it with anyone. If you did
      not ask for this, you can ignore this email.
    </Text>
  </Layout>
);
