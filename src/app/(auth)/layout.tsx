import type { Metadata } from "next";
import Footer from "@/components/footer";

// Signing in and up is nothing a search engine should list
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      {children}
      <Footer />
    </>
  );
}
