import { cookies } from "next/headers";
import { StorefrontFooter, StorefrontHeader } from "@/lib/theme/render";
import { loadStorefrontContext, resolveStorefront } from "@/lib/storefront/load";
import { PopupModal } from "@/lib/theme/popup";
import { CookieConsent } from "@/lib/theme/preferences";

export default async function StorefrontLayout({ children }: LayoutProps<"/">) {
  const store = await resolveStorefront();
  const ctx = store ? await loadStorefrontContext({ store, kind: "home" }) : null;
  const jar = await cookies();
  const consent = jar.get("noobshop_cookie_consent")?.value;
  return (
    <div className="flex min-h-screen flex-col">
      {ctx && <StorefrontHeader ctx={ctx} />}
      <main className="flex-1">{children}</main>
      {ctx && <StorefrontFooter ctx={ctx} />}
      {ctx?.popup && <PopupModal popup={ctx.popup} storeSlug={ctx.store.slug} />}
      {!consent && <CookieConsent />}
    </div>
  );
}
