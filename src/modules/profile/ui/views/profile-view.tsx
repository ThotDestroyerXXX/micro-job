import { Session } from "@/lib/auth";
import DataSection from "@/modules/account/ui/data-section";
import BlockedSection from "@/modules/block/ui/blocked-section";
import EmailSettings from "@/modules/notification/ui/email-settings";
import DeleteAccountSection from "@/modules/account/ui/delete-account-section";
import type { Reputation } from "@/modules/application/server/queries";
import BasicInfoSection from "../sections/basic-info-section";
import RatingReviewsSection from "../sections/rating-reviews-section";
import SkillSection from "../sections/skill-section";
import ContactInfoSection from "../sections/contact-info-section";
import PasswordSection from "../sections/password-section";
import LocationAvailabilitySection from "../sections/location-availability-section";

export default function ProfileView({
  user,
  reputation,
}: Readonly<{ user: Session["user"]; reputation: Reputation }>) {
  return (
    <div className='min-h-screen'>
      <div className='max-w-4xl mx-auto p-6 space-y-6'>
        <BasicInfoSection user={user} />
        <RatingReviewsSection
          reputation={reputation}
          userId={user.id}
          viewerId={user.id}
        />
        <SkillSection
          profileData={
            (user.skills as unknown as { name: string; years: number }[]) ?? []
          }
        />
        <LocationAvailabilitySection user={user} />
        <ContactInfoSection
          email={user.email}
          phone={user.phoneNumber ?? null}
          emailVerified={user.emailVerified ?? false}
        />
        <EmailSettings isAdmin={user.role === "admin"} />
        <PasswordSection />
        <BlockedSection />
        <DataSection />
        <DeleteAccountSection isAdmin={user.role === "admin"} />
      </div>
    </div>
  );
}
