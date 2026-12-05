import {
  Body,
  Container,
  Font,
  Head,
  Html,
  Section,
  Tailwind,
  Text,
} from "react-email";
import { BRAND_COLOR, SITE_NAME } from "@/lib/site";

// One file holds both weights. Mail programs that ignore it use Helvetica
const PLEX =
  "https://fonts.gstatic.com/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxeKYY.woff2";

/** The frame of every email: the name of the site over one bordered box. */
export const Layout = ({ children }: { children?: React.ReactNode }) => (
  <Html lang='en'>
    <Head>
      {[400, 600].map((weight) => (
        <Font
          key={weight}
          fontFamily='IBM Plex Sans'
          fallbackFontFamily='Helvetica'
          fontStyle='normal'
          fontWeight={weight}
          webFont={{ url: PLEX, format: "woff2" }}
        />
      ))}
    </Head>
    <Body style={{ margin: 0, padding: "0 12px", color: "#171717" }}>
      <Tailwind>
        <Container
          style={{ maxWidth: 520, margin: "0 auto", padding: "24px 0" }}
        >
          <Text
            className='m-0 mb-[12px] text-[18px] font-semibold'
            style={{ color: BRAND_COLOR }}
          >
            {SITE_NAME}
          </Text>
          <Section className='rounded-[6px] border border-solid border-[#e5e5e5] p-[20px]'>
            {children}
          </Section>
        </Container>
      </Tailwind>
    </Body>
  </Html>
);
