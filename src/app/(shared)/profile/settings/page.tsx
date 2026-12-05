import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import SettingsView from "@/modules/profile/ui/views/settings-view";

export const metadata = unlisted("Settings");

export default async function Page() {
  const { user } = await requireSession();

  return <SettingsView user={user} />;
}
