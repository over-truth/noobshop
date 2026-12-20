import { requireStore } from "@/lib/auth";
import { StoreSettingsForm } from "@/lib/admin/settings-forms";

export default async function StoreSettingsPage() {
  const { store } = await requireStore("settings");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">店铺信息</h1>
      <StoreSettingsForm
        initial={{
          name: store.name,
          description: store.description ?? "",
          contactEmail: store.contactEmail ?? "",
          baseCurrency: store.baseCurrency,
          locale: store.locale,
          country: store.country,
        }}
      />
    </div>
  );
}
