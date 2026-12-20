import { decryptSecret } from "./crypto";
import type { StoreRow } from "./tenant";

export type StoreKeys = { secret: string | null; publishable: string | null; webhook: string | null };

export function decryptedStoreKeys(store: StoreRow): StoreKeys {
  return {
    secret: decryptSecret(store.stripeSecretKeyEnc),
    publishable: store.stripePublishableKey,
    webhook: decryptSecret(store.stripeWebhookSecretEnc),
  };
}
