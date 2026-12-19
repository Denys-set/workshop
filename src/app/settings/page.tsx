import { AppHeader } from "@/components/app-header";
import { SettingsForm } from "@/components/settings-form";
import { requireUser } from "@/lib/auth/current-user";
import { parseSettings } from "@/lib/validation";

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = parseSettings(user.settings);
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-lg px-5 py-6">
        <h1 className="mb-4 text-2xl font-black">Settings</h1>
        <SettingsForm initial={settings} />
      </main>
    </>
  );
}
