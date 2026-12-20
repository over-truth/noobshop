import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Stores a cookie preference (locale or display currency) and returns to the
// current storefront page.
export async function setPreferenceAction(formData: FormData): Promise<void> {
  "use server";
  const kind = String(formData.get("kind") ?? "");
  const value = String(formData.get("value") ?? "");
  const back = String(formData.get("back") ?? "/");
  const jar = await cookies();
  if (kind === "currency") {
    jar.set("noobshop_currency", value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  } else if (kind === "locale") {
    jar.set("noobshop_locale", value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  } else if (kind === "cookie-consent") {
    jar.set("noobshop_cookie_consent", value, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  redirect(back);
}

export type PreferenceOption = { value: string; label: string };

export function PreferenceForm({
  kind,
  options,
  current,
  back,
}: {
  kind: "currency" | "locale";
  options: PreferenceOption[];
  current: string;
  back: string;
}) {
  return (
    <form action={setPreferenceAction} className="inline-flex items-center gap-1">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="back" value={back} />
      <select name="value" defaultValue={current} className="rounded border bg-transparent px-1 py-0.5 text-xs">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <button type="submit" className="text-xs underline">
        Set
      </button>
    </form>
  );
}

export function CookieConsent() {
  return (
    <form action={setPreferenceAction} className="fixed bottom-4 left-4 z-40 max-w-sm rounded-xl border bg-white p-4 text-xs shadow-lg">
      <input type="hidden" name="kind" value="cookie-consent" />
      <input type="hidden" name="back" value="/" />
      <p className="text-neutral-600">
        We use cookies to keep your cart and remember your preferences. See our{" "}
        <a href="/pages/privacy" className="underline">
          privacy policy
        </a>
        .
      </p>
      <div className="mt-3 flex gap-2">
        <button name="value" value="accepted" className="rounded-full bg-neutral-900 px-4 py-2 text-white">
          Accept
        </button>
        <button name="value" value="essential" className="rounded-full border px-4 py-2">
          Essential only
        </button>
      </div>
    </form>
  );
}
