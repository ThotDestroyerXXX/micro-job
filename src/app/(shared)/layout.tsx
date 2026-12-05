import Footer from "@/components/footer";
import Navbar from "@/components/navbar";
import { getSession } from "@/lib/session";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import TermsBanner from "@/modules/legal/ui/terms-banner";

export default async function SharedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = (await getSession())?.user;
  const mustAgree = !!user && user.termsVersion !== TERMS_VERSION;
  return (
    <>
      <Navbar />
      <div className='pt-20 max-sm:pb-20'>
        {mustAgree && <TermsBanner />}
        {children}
        <Footer className='mt-8' />
      </div>
    </>
  );
}
