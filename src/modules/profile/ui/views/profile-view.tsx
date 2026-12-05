import PageHeader from "@/components/page-header";
import type { Reputation } from "@/modules/application/server/queries";
import type { Session } from "@/lib/auth";
import type { Skill } from "@/lib/utils";
import AboutSection from "../sections/about-section";
import AvailabilitySection from "../sections/availability-section";
import ReviewsSection from "../sections/reviews-section";
import SkillSection from "../sections/skill-section";

export default function ProfileView({
  user,
  reputation,
}: Readonly<{ user: Session["user"]; reputation: Reputation }>) {
  return (
    <>
      <PageHeader
        title='Profile'
        description='What other members see about you.'
      />
      <AboutSection user={user} />
      <SkillSection skills={(user.skills as unknown as Skill[]) ?? []} />
      <AvailabilitySection accepting={user.isAcceptingJobs !== false} />
      <ReviewsSection
        reputation={reputation}
        userId={user.id}
        viewerId={user.id}
        isSelf
      />
    </>
  );
}
