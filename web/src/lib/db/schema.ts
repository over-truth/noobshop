import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Platform / tenancy
// ---------------------------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    name: varchar("name", { length: 120 }),
    locale: varchar("locale", { length: 10 }).notNull().default("zh"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const stores = pgTable(
  "stores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 63 }).notNull(),
    // Display / business settings
    description: text("description"),
    logoUrl: text("logo_url"),
    contactEmail: varchar("contact_email", { length: 255 }),
    baseCurrency: varchar("base_currency", { length: 3 }).notNull().default("USD"),
    locale: varchar("locale", { length: 10 }).notNull().default("en"),
    country: varchar("country", { length: 2 }).notNull().default("US"),
    // Plan / subscription
    plan: varchar("plan", { length: 30 }).notNull().default("starter"),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    subscriptionStatus: varchar("subscription_status", { length: 30 }).notNull().default("trialing"),
    stripeCustomerId: varchar("stripe_customer_id", { length: 120 }),
    stripeSubscriptionId: varchar("stripe_subscription_id", { length: 120 }),
    orderCount: integer("order_count").notNull().default(0),
    // Payments: merchant-owned Stripe keys (encrypted at rest)
    stripeSecretKeyEnc: text("stripe_secret_key_enc"),
    stripePublishableKey: text("stripe_publishable_key"),
    stripeWebhookSecretEnc: text("stripe_webhook_secret_enc"),
    stripeMode: varchar("stripe_mode", { length: 10 }).notNull().default("test"),
    // Settings blobs
    settings: jsonb("settings").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("stores_slug_uq").on(t.slug)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 20 }).notNull().default("owner"), // owner | staff(运营) | support(客服)
    invitedBy: uuid("invited_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("memberships_store_user_uq").on(t.storeId, t.userId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash)],
);

// Password-reset tokens (pre-tenant like sessions, so no RLS). Only the
// SHA-256 hash of the emailed token is stored.
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("password_reset_token_hash_uq").on(t.tokenHash), index("password_reset_user_idx").on(t.userId)],
);

export const domains = pgTable(
  "domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    hostname: varchar("hostname", { length: 255 }).notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    verified: boolean("verified").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("domains_hostname_uq").on(t.hostname)],
);

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 160 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("draft"), // draft | active | archived
    // Multi-language content: { en: {...}, zh: {...} }
    title: jsonb("title").notNull().default({}),
    description: jsonb("description").notNull().default({}),
    seoTitle: jsonb("seo_title").notNull().default({}),
    seoDescription: jsonb("seo_description").notNull().default({}),
    // Variants matrix metadata: [{ name: "Size", values: ["S","M"] }]
    options: jsonb("options").notNull().default([]),
    media: jsonb("media").notNull().default([]), // [{ url, alt }]
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("products_store_slug_uq").on(t.storeId, t.slug),
    index("products_store_status_idx").on(t.storeId, t.status),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull().default("Default"),
    sku: varchar("sku", { length: 100 }),
    // [{ name: "Size", value: "M" }]
    optionValues: jsonb("option_values").notNull().default([]),
    priceCents: integer("price_cents").notNull().default(0),
    compareAtCents: integer("compare_at_cents"),
    weightGrams: integer("weight_grams").notNull().default(0),
    inventoryQty: integer("inventory_qty").notNull().default(0),
    trackInventory: boolean("track_inventory").notNull().default(true),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("variants_product_idx").on(t.productId)],
);

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 160 }).notNull(),
    title: jsonb("title").notNull().default({}),
    productIds: jsonb("product_ids").notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("collections_store_slug_uq").on(t.storeId, t.slug)],
);

// ---------------------------------------------------------------------------
// Commerce
// ---------------------------------------------------------------------------

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 64 }).notNull(),
    email: varchar("email", { length: 255 }),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    // [{ variantId, quantity, priceCents, title }]
    items: jsonb("items").notNull().default([]),
    discountCode: varchar("discount_code", { length: 60 }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("carts_token_uq").on(t.token)],
);

export const checkoutSessions = pgTable(
  "checkout_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 64 }).notNull(),
    cartId: uuid("cart_id").references(() => carts.id, { onDelete: "set null" }),
    email: varchar("email", { length: 255 }),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    items: jsonb("items").notNull().default([]),
    shippingAddress: jsonb("shipping_address"),
    shippingRateCents: integer("shipping_rate_cents").notNull().default(0),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    discountCents: integer("discount_cents").notNull().default(0),
    taxCents: integer("tax_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    discountCode: varchar("discount_code", { length: 60 }),
    status: varchar("status", { length: 20 }).notNull().default("open"), // open | completed | abandoned
    stripeSessionId: varchar("stripe_session_id", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("checkout_token_uq").on(t.token),
    index("checkout_store_status_idx").on(t.storeId, t.status),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    email: varchar("email", { length: 255 }),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    shippingCents: integer("shipping_cents").notNull().default(0),
    discountCents: integer("discount_cents").notNull().default(0),
    taxCents: integer("tax_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    financialStatus: varchar("financial_status", { length: 20 }).notNull().default("pending"), // pending | paid | refunded | partially_refunded | voided
    fulfillmentStatus: varchar("fulfillment_status", { length: 20 }).notNull().default("unfulfilled"), // unfulfilled | fulfilled | partially_fulfilled
    shippingAddress: jsonb("shipping_address"),
    billingAddress: jsonb("billing_address"),
    note: text("note"),
    tags: jsonb("tags").notNull().default([]),
    discountCode: varchar("discount_code", { length: 60 }),
    shippingMethod: varchar("shipping_method", { length: 120 }),
    stripeSessionId: varchar("stripe_session_id", { length: 255 }),
    stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("orders_store_number_uq").on(t.storeId, t.number),
    index("orders_store_placed_idx").on(t.storeId, t.placedAt),
    index("orders_store_financial_idx").on(t.storeId, t.financialStatus),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id"),
    productId: uuid("product_id"),
    title: varchar("title", { length: 300 }).notNull(),
    variantTitle: varchar("variant_title", { length: 200 }),
    sku: varchar("sku", { length: 100 }),
    quantity: integer("quantity").notNull().default(1),
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const fulfillments = pgTable("fulfillments", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  trackingCompany: varchar("tracking_company", { length: 120 }),
  trackingNumber: varchar("tracking_number", { length: 120 }),
  trackingUrl: text("tracking_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const refunds = pgTable("refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  amountCents: integer("amount_cents").notNull().default(0),
  reason: text("reason"),
  stripeRefundId: varchar("stripe_refund_id", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Marketing
// ---------------------------------------------------------------------------

export const discounts = pgTable(
  "discounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 60 }).notNull(),
    kind: varchar("kind", { length: 20 }).notNull().default("percentage"), // percentage | fixed
    value: integer("value").notNull().default(0), // percent (0-100) or cents
    minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("discounts_store_code_uq").on(t.storeId, sql`upper(${t.code})`)],
);

export const emailSubscribers = pgTable(
  "email_subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    source: varchar("source", { length: 60 }).notNull().default("footer"),
    confirmed: boolean("confirmed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("subscribers_store_email_uq").on(t.storeId, sql`lower(${t.email})`)],
);

export const abandonedCheckouts = pgTable(
  "abandoned_checkouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    checkoutId: uuid("checkout_id").notNull(),
    email: varchar("email", { length: 255 }),
    totalCents: integer("total_cents").notNull().default(0),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    recoveryEmailSentAt: timestamp("recovery_email_sent_at", { withTimezone: true }),
    recoveredOrderId: uuid("recovered_order_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("abandoned_checkout_uq").on(t.checkoutId)],
);

export const popups = pgTable("popups", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  title: jsonb("title").notNull().default({}),
  body: jsonb("body").notNull().default({}),
  ctaText: jsonb("cta_text").notNull().default({}),
  collectEmail: boolean("collect_email").notNull().default(true),
  delaySeconds: integer("delay_seconds").notNull().default(5),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Theme system
// ---------------------------------------------------------------------------

export const themes = pgTable(
  "themes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").references(() => stores.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    developer: varchar("developer", { length: 120 }),
    version: varchar("version", { length: 30 }).notNull().default("1.0.0"),
    status: varchar("status", { length: 20 }).notNull().default("official"), // official | installed | draft
    colorScheme: jsonb("color_scheme").notNull().default({}),
    // Section presets shipped with the theme: { sections: [...] } for home page
    presets: jsonb("presets").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("themes_store_idx").on(t.storeId)],
);

export const themeVersions = pgTable("theme_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").references(() => stores.id, { onDelete: "cascade" }),
  themeId: uuid("theme_id").notNull().references(() => themes.id, { onDelete: "cascade" }),
  version: varchar("version", { length: 30 }).notNull(),
  changelog: text("changelog"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pages = pgTable(
  "pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    themeId: uuid("theme_id").references(() => themes.id, { onDelete: "set null" }),
    kind: varchar("kind", { length: 20 }).notNull(), // home | product | collection | page | cart | checkout | thanks | 404
    handle: varchar("handle", { length: 120 }),
    title: jsonb("title").notNull().default({}),
    // [{ id, type, settings: {...} }]
    sections: jsonb("sections").notNull().default([]),
    published: boolean("published").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("pages_store_kind_handle_uq").on(t.storeId, t.kind, t.handle),
    index("pages_store_idx").on(t.storeId),
  ],
);

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    filename: varchar("filename", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    storageKey: text("storage_key").notNull(),
    url: text("url").notNull(),
    alt: varchar("alt", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("media_store_idx").on(t.storeId)],
);

export const shippingProfiles = pgTable("shipping_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull().default("Default"),
  isDefault: boolean("is_default").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shippingRates = pgTable("shipping_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  profileId: uuid("profile_id").notNull().references(() => shippingProfiles.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  // ["US","CA"] or ["*"] for rest of world
  countryCodes: jsonb("country_codes").notNull().default(["*"]),
  priceCents: integer("price_cents").notNull().default(0),
  minWeightGrams: integer("min_weight_grams").notNull().default(0),
  maxWeightGrams: integer("max_weight_grams"),
  minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
  maxSubtotalCents: integer("max_subtotal_cents"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const taxSettings = pgTable("tax_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  taxIncluded: boolean("tax_included").notNull().default(false),
  defaultRateBps: integer("default_rate_bps").notNull().default(0),
  // { "DE": 1900, "US-CA": 725 }
  rates: jsonb("rates").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const currencyRates = pgTable(
  "currency_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    currency: varchar("currency", { length: 3 }).notNull(),
    rate: numeric("rate", { precision: 18, scale: 8 }).notNull(),
  },
  (t) => [uniqueIndex("currency_rates_store_currency_uq").on(t.storeId, t.currency)],
);

// ---------------------------------------------------------------------------
// Platform APIs
// ---------------------------------------------------------------------------

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 12 }).notNull(),
  keyHash: text("key_hash").notNull(),
  scopes: jsonb("scopes").notNull().default(["read_write"]),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookEndpoints = pgTable("webhook_endpoints", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  topics: jsonb("topics").notNull().default([]),
  secret: text("secret").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  endpointId: uuid("endpoint_id").notNull().references(() => webhookEndpoints.id, { onDelete: "cascade" }),
  topic: varchar("topic", { length: 80 }).notNull(),
  payload: jsonb("payload").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending | delivered | failed
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  userId: uuid("user_id"),
  action: varchar("action", { length: 80 }).notNull(),
  entity: varchar("entity", { length: 80 }),
  entityId: varchar("entity_id", { length: 80 }),
  detail: jsonb("detail").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailMessages = pgTable("email_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 60 }).notNull(),
  toEmail: varchar("to_email", { length: 255 }).notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("queued"), // queued | sent | failed | logged
  providerId: text("provider_id"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const platformEvents = pgTable("platform_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  storeId: uuid("store_id"),
  type: varchar("type", { length: 80 }).notNull(),
  payload: jsonb("payload").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Tenant-scoped tables protected by Postgres row-level security.
export const TENANT_TABLES = [
  "memberships",
  "domains",
  "products",
  "product_variants",
  "collections",
  "carts",
  "checkout_sessions",
  "orders",
  "order_items",
  "fulfillments",
  "refunds",
  "discounts",
  "email_subscribers",
  "abandoned_checkouts",
  "popups",
  "pages",
  "shipping_profiles",
  "shipping_rates",
  "tax_settings",
  "currency_rates",
  "api_keys",
  "webhook_endpoints",
  "webhook_deliveries",
  "audit_logs",
  "email_messages",
  "media_assets",
  "themes",
  "theme_versions",
] as const;
