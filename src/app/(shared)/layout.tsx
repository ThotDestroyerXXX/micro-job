import Navbar from "@/components/navbar";

export default function SharedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Navbar />
      <div className='pt-20 max-sm:pb-20'>{children}</div>
    </>
  );
}
