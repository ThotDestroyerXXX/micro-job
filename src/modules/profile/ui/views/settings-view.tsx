import PageHeader from "@/components/page-header";
import type { Session } from "@/lib/auth";
import DataSection from "@/modules/account/ui/data-section";
import DeleteAccountSection from "@/modules/account/ui/delete-account-section";
import BlockedSection from "@/modules/block/ui/blocked-section";
import EmailSettings from "@/modules/notification/ui/email-settings";
import ContactSection from "../sections/contact-section";
import PasswordSection from "../sections/password-section";

export default function SettingsView({
  user,
}: Readonly<{ user: Session["user"] }>) {
  const isAdmin = user.role === "admin";
  return (
    <>
      <PageHeader
        title='Settings'
        description='How to reach you, and your account.'
      />
      <ContactSection
        email={user.email}
        phone={user.phoneNumber ?? null}
        emailVerified={user.emailVerified ?? false}
      />
      <EmailSettings isAdmin={isAdmin} />
      <PasswordSection />
      <BlockedSection />
      <DataSection />
      <DeleteAccountSection isAdmin={isAdmin} />
    </>
  );
}
