import ProfileMenu from "@/modules/profile/ui/components/profile-menu";

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className='mx-auto min-h-screen max-w-5xl space-y-4 p-4 sm:p-6 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 md:space-y-0'>
      <ProfileMenu />
      <main className='min-w-0 space-y-4'>{children}</main>
    </div>
  );
}
