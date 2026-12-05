import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/footer";
import { SITE_NAME } from "@/lib/site";

// Signing in and up is nothing a search engine should list
export const metadata: Metadata = { robots: { index: false, follow: true } };

/** The name of the site over one narrow form, on the plain background. */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className='flex min-h-screen flex-col'>
      <main className='flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10'>
        <Link href='/' className='font-baumans text-3xl'>
          {SITE_NAME}
        </Link>
        {children}
      </main>
      <Footer />
    </div>
  );
}
